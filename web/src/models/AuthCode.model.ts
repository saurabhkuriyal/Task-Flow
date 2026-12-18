import { Schema, model, models } from 'mongoose';

const schema = new Schema({
  code: { type: String, unique: true },
  userId: String,
  codeChallenge: String,
  redirectUri: String,
  expiresAt: { type: Date, expires: 0 }, // MongoDB auto-deletes
});

export default models.AuthCode || model('AuthCode', schema);