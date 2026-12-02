import { Kafka, logLevel, Partitioners, type Consumer, type Producer } from 'kafkajs';
import type { KafkaEventMap } from './events';
import type { KafkaTopic } from './topics';

export function getKafkaBrokers(): string[] {
  const raw = process.env.KAFKA_BROKERS ?? 'localhost:19092';
  return raw
    .split(',')
    .map((b) => b.trim())
    .filter(Boolean);
}

export function createKafkaClient(clientId: string): Kafka {
  return new Kafka({
    clientId,
    brokers: getKafkaBrokers(),
    logLevel: logLevel.WARN,
    retry: {
      initialRetryTime: 300,
      retries: 10,
    },
  });
}

export class KafkaEventProducer {
  private readonly producer: Producer;
  private connected = false;

  constructor(clientId: string) {
    const kafka = createKafkaClient(clientId);
    this.producer = kafka.producer({
      createPartitioner: Partitioners.LegacyPartitioner,
    });
  }

  async connect(): Promise<void> {
    if (!this.connected) {
      await this.producer.connect();
      this.connected = true;
    }
  }

  async publish<T extends KafkaTopic>(
    topic: T,
    key: string,
    payload: KafkaEventMap[T],
  ): Promise<void> {
    if (!this.connected) {
      await this.connect();
    }
    await this.producer.send({
      topic,
      messages: [
        {
          key,
          value: JSON.stringify(payload),
        },
      ],
    });
  }

  async disconnect(): Promise<void> {
    if (this.connected) {
      await this.producer.disconnect();
      this.connected = false;
    }
  }
}

export type TypedEventHandler<T extends KafkaTopic> = (
  payload: KafkaEventMap[T],
  meta: { topic: T; partition: number; offset: string; key: string | null },
) => Promise<void>;

export class KafkaEventConsumer {
  private readonly consumer: Consumer;
  private connected = false;

  constructor(clientId: string, groupId: string) {
    const kafka = createKafkaClient(clientId);
    this.consumer = kafka.consumer({ groupId });
  }

  async connect(): Promise<void> {
    if (!this.connected) {
      await this.consumer.connect();
      this.connected = true;
    }
  }

  async subscribe<T extends KafkaTopic>(
    topics: T[],
    handler: TypedEventHandler<T>,
    options?: { fromBeginning?: boolean; propagateHandlerErrors?: boolean },
  ): Promise<void> {
    if (!this.connected) {
      await this.connect();
    }

    for (const topic of topics) {
      await this.consumer.subscribe({
        topic,
        fromBeginning: options?.fromBeginning ?? false,
      });
    }

    await this.consumer.run({
      eachMessage: async ({ topic, partition, message }) => {
        if (!message.value) return;
        let parsed: KafkaEventMap[T];
        try {
          parsed = JSON.parse(message.value.toString('utf8')) as KafkaEventMap[T];
        } catch (error) {
          console.error(`[KafkaConsumer][${topic}] Invalid JSON:`, error);
          return;
        }
        try {
          await handler(parsed, {
            topic: topic as T,
            partition,
            offset: message.offset,
            key: message.key ? message.key.toString('utf8') : null,
          });
        } catch (error) {
          console.error(`[KafkaConsumer][${topic}] Error processing message:`, error);
          if (options?.propagateHandlerErrors) throw error;
        }
      },
    });
  }

  async disconnect(): Promise<void> {
    if (this.connected) {
      await this.consumer.disconnect();
      this.connected = false;
    }
  }
}
