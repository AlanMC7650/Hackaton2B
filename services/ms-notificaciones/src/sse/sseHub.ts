import type { Response } from 'express';

export class SseHub {
  private readonly clientsByUser = new Map<string, Set<Response>>();
  private readonly heartbeatTimers = new WeakMap<Response, NodeJS.Timeout>();

  register(userId: string, res: Response): void {
    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders?.();

    let clients = this.clientsByUser.get(userId);
    if (!clients) {
      clients = new Set();
      this.clientsByUser.set(userId, clients);
    }
    clients.add(res);

    this.writeEvent(res, 'connected', {
      userId,
      connectedAt: new Date().toISOString(),
    });

    const heartbeat = setInterval(() => {
      if (!res.writableEnded) {
        res.write(`: heartbeat ${Date.now()}\n\n`);
      }
    }, 20_000);
    this.heartbeatTimers.set(res, heartbeat);

    res.on('close', () => {
      this.unregister(userId, res);
    });
  }

  unregister(userId: string, res: Response): void {
    const timer = this.heartbeatTimers.get(res);
    if (timer) {
      clearInterval(timer);
      this.heartbeatTimers.delete(res);
    }

    const clients = this.clientsByUser.get(userId);
    if (clients) {
      clients.delete(res);
      if (clients.size === 0) {
        this.clientsByUser.delete(userId);
      }
    }
  }

  sendToUser(userId: string, eventName: string, payload: unknown): number {
    const clients = this.clientsByUser.get(userId);
    if (!clients || clients.size === 0) return 0;

    let delivered = 0;
    for (const res of clients) {
      if (!res.writableEnded) {
        this.writeEvent(res, eventName, payload);
        delivered += 1;
      }
    }
    return delivered;
  }

  getConnectedClientsCount(): number {
    let total = 0;
    for (const set of this.clientsByUser.values()) {
      total += set.size;
    }
    return total;
  }

  private writeEvent(res: Response, eventName: string, payload: unknown): void {
    res.write(`event: ${eventName}\n`);
    res.write(`data: ${JSON.stringify(payload)}\n\n`);
  }
}
