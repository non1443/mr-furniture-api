const mongoose = require("mongoose");

// 🔹 หมวดหมู่หลัก (Category)
const CategorySchema = new mongoose.Schema({
    name: { type: String, required: true },
});
const Category = mongoose.model("Category", CategorySchema);

// 🔹 สินค้า (Product)
const ProductSchema = new mongoose.Schema({
    name: { type: String, required: true },
    category: { type: String, required: true }, // ✅ เปลี่ยนเป็น string
    price: { type: Number, required: true },
    model: { type: String, required: true },
    width: { type: Number },
    depth: { type: Number },
    height: { type: Number },
    upholstery: { type: String },
    frame_material: { type: String },
    production_time: { type: String },
    color: { type: String },
});
const Product = mongoose.model("Product", ProductSchema);

// 🔹 BOQ (Bill of Quantity)
const BOQSchema = new mongoose.Schema({
    project_id: { type: mongoose.Schema.Types.ObjectId, ref: "Project", required: true },
    product_id: { type: mongoose.Schema.Types.ObjectId, ref: "Product", required: true },
    unitprice: { type: Number, required: true },
    totalprice: { type: Number, required: true },
});
const BOQ = mongoose.model("BOQ", BOQSchema);

// 🔹 โปรเจกต์ (Project)
const ProjectSchema = new mongoose.Schema({
    name: { type: String, required: true },
    start_date: { type: Date },
    end_date: { type: Date },
    status: { type: String, enum: ["Planned", "Ongoing", "Completed"], default: "Planned" },
    budget: { type: Number },
});
const Project = mongoose.model("Project", ProjectSchema);

module.exports = { Category, Product, BOQ, Project };
