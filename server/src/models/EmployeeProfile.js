const mongoose = require("mongoose");

const imageSchema = new mongoose.Schema(
  { data: Buffer, contentType: String },
  { _id: false }
);


const employeeProfileSchema = new mongoose.Schema(

    {
    // Employee personal details
    firstName: {
      type: String,
      required: true,
      trim: true,
    },

     lastName: {
      type: String,
      required: true,
      trim: true,
    },

     email: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
    },

     phone: {
      type: String,
      required: true,
      trim: true,
    },

     address: {
      type: String,
      required: true,
      trim: true,
    },

    nicNumber: {
      type: String,
      required: true,
      trim: true,
      uppercase: true,
    },

    // Main skill group (first category the employee ticked, e.g. "Air Conditioning").
    skill: {
      type: String,
      trim: true,
    },

    // Every category the employee has ticked services in.
    skillGroups: [{ type: String, trim: true }],

    // Services the employee ticked as "I can do this" (all inside the skill group above).
    services: [
      {
        service: { type: mongoose.Schema.Types.ObjectId, ref: "Service" },
        name: { type: String, trim: true },
        _id: false,
      },
    ],

    // OLD field: category chosen before the skill list existed. Kept optional so older records stay valid.
    skillCategory: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Category",
    },

    // Required employee images
    nicFrontImage: {
      type: imageSchema,
      required: true,
      select: false,
    },

     nicBackImage: {
      type: imageSchema,
      required: true,
      select: false,
    },

    profilePhoto: {
      type: imageSchema,
      required: true,
      select: false,
    },

    // Admin approval status
    registrationStatus: {
      type: String,
      enum: ["Pending Approval", "Approved", "Rejected"],
      default: "Pending Approval",
    },

     rejectionReason: {
      type: String,
      trim: true,
    },

     reviewedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
    },

    reviewedAt: {
      type: Date,
    },

    // Generated only after admin approval
    employeeId: {
      type: String,
      unique: true,
      sparse: true,
    },
    
     // Linked User account after approval
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
    },
  },
   {
    collection: "employeeprofiles",
    timestamps: true,
  }
);

module.exports = mongoose.model(
  "EmployeeProfile",
  employeeProfileSchema
);