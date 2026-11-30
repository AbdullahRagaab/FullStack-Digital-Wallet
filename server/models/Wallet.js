import mongoose from 'mongoose';

const historySchema = new mongoose.Schema(
  {
    type: { type: String, enum: ['deposit', 'withdraw', 'transfer'], required: true },
    amountCents: { type: Number, required: true },
    counterpart: { type: String },
    status: { type: String, default: 'completed' },
    date: { type: Date, default: Date.now },
    metadata: { type: Map, of: String },
  },
  { _id: false, toJSON: { virtuals: true }, toObject: { virtuals: true }, id: false },
);
historySchema.virtual('amount').get(function amount() {
  return this.amountCents / 100;
});

const walletSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
    balanceCents: {
      type: Number,
      default: 0,
      min: 0,
      validate: { validator: Number.isInteger, message: 'balanceCents must be a whole number' },
    },
    currency: { type: String, default: 'USD' },
    history: [historySchema],
  },
  { timestamps: true, toJSON: { virtuals: true }, toObject: { virtuals: true }, id: false },
);
walletSchema.virtual('balance').get(function balance() {
  return this.balanceCents / 100;
});

const Wallet = mongoose.model('Wallet', walletSchema);

export default Wallet;
