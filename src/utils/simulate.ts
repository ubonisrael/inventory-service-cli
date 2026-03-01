import { reserveInventory } from "../inventory-service.js";

export async function simulateConcurrentBookings(
  inventoryKey: string,
  attempts: number,
  quantityPerAttempt: number,
) {
  console.log("\nSimulating concurrent booking attempts...\n");

  const results = await Promise.allSettled(
    Array.from({ length: attempts }).map(async (_, i) => {
      try {
        const reservation = await reserveInventory(
          inventoryKey,
          quantityPerAttempt,
        );

        console.log(`✔ Booking ${i + 1} reserved (${quantityPerAttempt})`);

        return reservation;
      } catch (error) {
        console.log(`✖ Booking ${i + 1} failed (insufficient inventory)`);
        throw error;
      }
    }),
  );

  return results;
}