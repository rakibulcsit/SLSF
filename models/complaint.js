import mongoose from 'mongoose';

const complaintSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    complaintType: {
      type: String,
      required: true,
      enum: [
        'Poor Service Quality',
        'Overcharging / Price Issue',
        'Provider Did Not Arrive',
        'Unprofessional Behavior',
        'Cancellation / Delay Issue',
        'Account or Payment Problem',
        'Other',
      ],
      default: 'Poor Service Quality',
    },
    description: {
      type: String,
      required: true,
      trim: true,
      maxlength: 1000,
    },
    relatedBooking: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Booking',
      default: null,
    },
    againstUser: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    status: {
      type: String,
      enum: ['pending', 'in_progress', 'resolved', 'rejected'],
      default: 'pending',
    },
    adminResponse: {
      type: String,
      default: '',
      trim: true,
    },
    resolvedAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true }
);

export default mongoose.model('Complaint', complaintSchema);
