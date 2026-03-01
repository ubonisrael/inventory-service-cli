import { randomUUID } from "crypto";
import { redisClient } from "./config/redis.js";

const RESERVATION_TTL_SECONDS = 900; // 15 minutes

export interface Reservation {
  reservationId: string;
  quantity: number;
  expiresIn: number;
}

/**
 * Atomically checks and reserves inventory using Redis Lua scripting.
 * Prevents overselling under concurrent access.
 */
export async function reserveInventory(
  inventoryKey: string,
  quantity: number
): Promise<Reservation> {
  if (quantity <= 0) {
    throw new Error("Quantity must be greater than zero.");
  }

  const luaScript = `
    local key = KEYS[1]
    local qty = tonumber(ARGV[1])
    local current = tonumber(redis.call('GET', key) or '0')

    if current < qty then
      return -1
    end

    redis.call('DECRBY', key, qty)
    return current - qty
  `;

  const result = await redisClient.eval(luaScript, {
    keys: [inventoryKey],
    arguments: [quantity.toString()],
  });

  if (result === -1) {
    throw new Error("Insufficient inventory available.");
  }

  const reservationId = `reservation:${inventoryKey}:${randomUUID()}`;

  await redisClient.set(reservationId, quantity, {
    EX: RESERVATION_TTL_SECONDS,
  });

  return {
    reservationId,
    quantity,
    expiresIn: RESERVATION_TTL_SECONDS,
  };
}

/**
 * Rolls back a reservation if a downstream transaction fails.
 */
export async function rollbackReservation(
  inventoryKey: string,
  reservationId: string
): Promise<void> {
  const quantity = await redisClient.get(reservationId);

  if (!quantity) return; // Already expired or confirmed

  const pipeline = redisClient.multi();

  pipeline.incrBy(inventoryKey, Number(quantity));
  pipeline.del(reservationId);

  await pipeline.exec();
}

/**
 * Confirms reservation after successful transaction.
 */
export async function confirmReservation(
  reservationId: string
): Promise<void> {
  await redisClient.del(reservationId);
}
