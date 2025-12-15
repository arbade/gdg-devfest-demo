export default () => ({
  port: parseInt(process.env.PORT, 10) || 3007,
  cors: {
    origin: process.env.CORS_ORIGIN || 'http://localhost:3000',
  },
  jwt: {
    secret: process.env.JWT_SECRET || 'websocket-service-secret',
  },
  kafka: {
    brokers: process.env.KAFKA_BROKERS?.split(',') || ['localhost:9092'],
    clientId: process.env.KAFKA_CLIENT_ID || 'websocket-service',
    groupId: process.env.KAFKA_GROUP_ID || 'websocket-service-group',
  },
});
