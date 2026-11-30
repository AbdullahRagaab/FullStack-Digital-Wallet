import mongoose from 'mongoose';

// Money is stored as whole cents (integers). `amount` is a dollar view for the API.
const transactionSchema = new mongoose.Schema(
  {
    type: { type: String, enum: ['deposit', 'withdraw', 'transfer'], required: true },
    amountCents: {
      type: Number,
      required: true,
      validate: { validator: Number.isInteger, message: 'amountCents must be a whole number' },
    },
    fromUser: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    toUser: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    status: { type: String, enum: ['pending', 'completed', 'failed'], default: 'pending' },
    reference: { type: String },
  },
  { timestamps: true, toJSON: { virtuals: true }, toObject: { virtuals: true }, id: false },
);

transactionSchema.virtual('amount').get(function amount() {
  return this.amountCents / 100;
});

const Transaction = mongoose.model('Transaction', transactionSchema);

export default Transaction;
