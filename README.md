# Distributed Inventory Reservation System (Node.js + Redis)

## Overview

This project demonstrates a concurrency-safe inventory reservation mechanism built with **Node.js** and **Redis**.

It includes an interactive CLI application that simulates multiple concurrent booking attempts against limited inventory to demonstrate atomic reservations, failure handling, and rollback behavior.

The goal of this project is to show practical handling of:

- Race conditions  
- Atomic operations  
- Distributed state management  
- Reservation expiration  
- Failure recovery  

---

## The Problem

When multiple users attempt to reserve limited inventory simultaneously, non-atomic operations can lead to overselling.

### Example Race Condition (Without Atomic Protection)

1. User A checks inventory → 5 available  
2. User B checks inventory → 5 available  
3. Both decrement → inventory becomes -1  

In horizontally scaled systems, this problem becomes even more likely.

---

## The Solution

This implementation solves the problem by:

- Using a Redis **Lua script** to atomically check and decrement inventory
- Storing reservation records with a **TTL (time-to-live)** to auto-expire abandoned reservations
- Providing **explicit rollback logic** to restore inventory if downstream operations fail
- Supporting safe execution under concurrent booking attempts

---

## Architecture

### 1. Atomic Reservation (Lua Script)

Inventory validation and decrement are performed in a single atomic operation inside Redis:

- Checks current inventory
- Verifies sufficient quantity
- Decrements if valid
- Rejects if insufficient

This prevents race conditions entirely.

---

### 2. Reservation Record with Expiration

Each successful reservation:

- Generates a unique reservation ID
- Stores the reserved quantity in Redis
- Applies a TTL (default: 15 minutes)

If a process crashes or the user abandons checkout, the reservation expires automatically.

---

### 3. Confirmation & Rollback

After reserving inventory, the system simulates an external transaction (e.g., payment processing).

If successful:
- Reservation record is removed.

If failed:
- Inventory is restored using a Redis transaction (`MULTI/EXEC`).
- Reservation record is deleted.

This ensures inventory consistency across distributed systems.

---

## Interactive CLI Demo

The project includes an interactive CLI that allows you to simulate concurrent booking attempts.

### What It Demonstrates

- Multiple simultaneous reservation attempts
- Atomic success/failure behavior
- Prevention of overselling
- Optional confirmation or rollback
- Final inventory reconciliation

---

## Running the Project

### 1. Install Dependencies

```bash
npm install
```

### 2. Start Redis

Make sure Redis is running locally:

```bash
redis-server
```

Or use Docker:

```bash
docker run -p 6379:6379 redis
```

### 3. Build the Project

```bash
npm run build
```

### 4. Run the CLI

```bash
node dist/cli.js
```

---

## Example Demo Scenario

Initial Inventory: 10  
Concurrent Attempts: 5  
Quantity Per Attempt: 3  

Expected Result:

- Only 3 reservations succeed (3 × 3 = 9)
- Remaining attempts fail
- Inventory never drops below zero

This demonstrates correct atomic behavior under concurrency.

---

## Why I Built This

This is a distilled, standalone version of a distributed reservation orchestration system I designed for a production-grade transactional platform.

I wanted to create a clean, self-contained demonstration of:

- Concurrency-safe resource allocation  
- Failure handling strategies  
- Atomic state transitions  
- Practical distributed systems thinking  

Without relying on framework abstractions.

---

## Key Engineering Concepts Demonstrated

- Redis Lua scripting for atomic operations  
- Optimistic concurrency control  
- Distributed reservation strategy  
- TTL-based expiration design  
- Multi-step transactional integrity  
- Promise.allSettled for concurrent simulation  

---

## Potential Extensions

- Background worker for expired reservation reconciliation  
- Load testing mode (stress simulation)  
- Metrics logging & monitoring  
- Integration with a payment gateway simulator  

---

## Tech Stack

- Node.js  
- TypeScript  
- Redis  
- CLI via Node readline  

---

## Summary

This project demonstrates practical backend engineering skills required for systems that must maintain strong consistency under concurrent access — such as booking platforms, payment systems, and resource allocation services.

It reflects real-world concerns around data integrity, scalability, and failure recovery.
