const mongoose = require("mongoose");

const PremiumSubscriptionSchema = new mongoose.Schema(
  {
    user: { 
      type: mongoose.Schema.Types.ObjectId, 
      ref: "User", 
      required: true,
      unique: true // Each user can only have one active subscription
    },

    // Type of subscription
    planType: { 
      type: String, 
      enum: ["premium", "verified", "organization"], 
      required: true 
    },

    // Subscription status
    status: { 
      type: String, 
      enum: ["active", "paused", "cancelled", "expired"], 
      default: "active" 
    },

    // Subscription period
    startedAt: { type: Date, default: Date.now },
    expiresAt: { type: Date }, // For auto-expiry or renewals

    // Pricing & billing
    price: { type: Number, default: 0 },
    currency: { type: String, default: "USD" },
    paymentMethod: { type: String, enum: ["card", "paypal", "crypto"], default: "card" },

    // Features unlocked
    features: [{
      name: String, 
      description: String
    }],

    // Auto-renewal
    autoRenew: { type: Boolean, default: true }
  },
  { timestamps: true }
);

module.exports = mongoose.model("PremiumSubscription", PremiumSubscriptionSchema);
