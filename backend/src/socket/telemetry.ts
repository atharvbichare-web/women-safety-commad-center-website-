import { Server } from 'socket.io';
import { Alert } from '../models/surveillance.js';
export const publishAlert = (io: Server, alert: Alert) => io.emit('surveillance:alert', alert);
export const publishTelemetry = (io: Server, payload: unknown) => io.emit('surveillance:telemetry', payload);
