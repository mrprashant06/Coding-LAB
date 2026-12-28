const mongoose = require("mongoose");

const columnSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    type: { type: String, required: true },
    note: { type: String, default: "" },
  },
  { _id: false }
);

const sqlDatasetSchema = new mongoose.Schema(
  {
    datasetId: { type: String, required: true, unique: true, index: true },
    name: { type: String, required: true },
    description: { type: String, required: true },
    tables: [
      {
        name: { type: String, required: true },
        description: { type: String, default: "" },
        columns: [columnSchema],
      },
    ],
    schemaSql: { type: String, required: true },
    seedSql: { type: String, required: true },
  },
  { timestamps: true }
);

module.exports = mongoose.model("SqlDataset", sqlDatasetSchema);
