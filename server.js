require("dotenv").config();
const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");
const { Category, Product, BOQ, Project } = require("./router");

const app = express();
const PORT = process.env.PORT || 5000;

// ---- MongoDB ----
mongoose
    .connect(process.env.MONGO_URI /*, { useNewUrlParser: true, useUnifiedTopology: true }*/)
    .then(() => console.log("✅ MongoDB Connected"))
    .catch((err) => console.error("❌ MongoDB Error:", err));

app.use(cors());
app.use(express.json());

// -----------------------------------------------------
// Utils
// -----------------------------------------------------
function escapeRegex(str = "") {
    // ป้องกัน regex injection เวลาค้นหาแบบ partial
    return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function toNumber(val, fallback) {
    const n = Number(val);
    return Number.isFinite(n) ? n : fallback;
}

// -----------------------------------------------------
// CATEGORY API
// -----------------------------------------------------
app.get("/api/categories", async (req, res) => {
    try {
        const categories = await Category.find();
        res.json(categories);
    } catch (e) {
        res.status(500).json({ error: "Fetch categories failed", details: e.message });
    }
});

app.get("/api/categories/:id", async (req, res) => {
    try {
        const cat = await Category.findById(req.params.id);
        if (!cat) return res.status(404).json({ error: "Category not found" });
        res.json(cat);
    } catch (e) {
        res.status(500).json({ error: "Fetch category failed", details: e.message });
    }
});

app.post("/api/categories", async (req, res) => {
    try {
        const newCategory = new Category(req.body);
        await newCategory.save();
        res.json({ message: "✅ Category Added", data: newCategory });
    } catch (e) {
        res.status(400).json({ error: "Create category failed", details: e.message });
    }
});

// -----------------------------------------------------
// PRODUCT API (ค้นหาอยู่ตรงนี้)
// -----------------------------------------------------
/**
 * GET /api/products
 * พารามิเตอร์ (ทั้งหมดเป็น optional):
 *  - q: คำค้นหาแบบ partial บน name (case-insensitive)
 *  - exact: ถ้า exact=1 จะจับคู่ name ตรงเป๊ะ (ignore case) แล้ว “คืนทั้งหมดที่ชื่อเดียวกัน”
 *  - model: ค้นหา model ตรงเป๊ะ
 *  - category: filter ตาม categoryId
 *  - color: filter ตามสี
 *  - minPrice, maxPrice: กรองช่วงราคา
 *  - page, limit: pagination (default page=1, limit=50)
 *  - sort: ฟิลด์สำหรับ sort เช่น "price", "-price", "name", "-name"
 */
app.get("/api/products", async (req, res) => {
    try {
        const {
            q,
            exact,
            model,
            category,
            color,
            minPrice,
            maxPrice,
            page = 1,
            limit = 50,
            sort,
        } = req.query;

        const find = {};

        // กรองตามหมวด/สี/ราคา
        if (category) find.category = category;
        if (color) find.color = color;

        const minP = toNumber(minPrice, null);
        const maxP = toNumber(maxPrice, null);
        if (minP != null || maxP != null) {
            find.price = {};
            if (minP != null) find.price.$gte = minP;
            if (maxP != null) find.price.$lte = maxP;
        }

        // ค้นหา model ตรงเป๊ะ
        if (model) {
            find.model = model;
        }

        // โหมดค้นหา name
        if (q && String(exact) === "1") {
            // exact name: หาแบบตรงเป๊ะ (ignore case) แล้ว “คืนทั้งหมดที่ชื่อเดียวกัน”
            // ทำสองสเต็ปเพื่อให้ได้ชื่อที่ match ก่อน
            const nameDoc = await Product.findOne({ name: { $regex: `^${escapeRegex(q)}$`, $options: "i" } })
                .select("name")
                .lean();
            if (!nameDoc) return res.json([]); // ไม่มีชื่อที่ตรงเป๊ะ

            find.name = nameDoc.name; // ใช้ชื่อจริงที่ตรงเป๊ะ (รักษาเคส) เพื่อดึง “ทั้งหมดที่ชื่อนี้”
        } else if (q) {
            // partial match
            find.name = { $regex: escapeRegex(q), $options: "i" };
        }

        // pagination + sort
        const pageNum = Math.max(1, parseInt(page, 10));
        const limitNum = Math.min(200, Math.max(1, parseInt(limit, 10)));
        const skip = (pageNum - 1) * limitNum;

        const queryExec = Product.find(find).skip(skip).limit(limitNum);
        if (sort) queryExec.sort(sort);

        const [items, total] = await Promise.all([
            queryExec.lean(),
            Product.countDocuments(find),
        ]);

        res.json({
            total,
            page: pageNum,
            limit: limitNum,
            items,
        });
    } catch (e) {
        res.status(500).json({ error: "Fetch products failed", details: e.message });
    }
});

// ดึงสินค้าตามหมวดหมู่ (เดิม)
app.get("/api/products/category/:categoryId", async (req, res) => {
    try {
        const products = await Product.find({ category: req.params.categoryId });
        res.json(products);
    } catch (e) {
        res.status(500).json({ error: "Fetch by category failed", details: e.message });
    }
});

// เพิ่มสินค้า (เดิม)
app.post("/api/products", async (req, res) => {
    try {
        const newProduct = new Product(req.body);
        await newProduct.save();
        res.json({ message: "✅ Product Added", data: newProduct });
    } catch (e) {
        res.status(400).json({ error: "Create product failed", details: e.message });
    }
});

// ค้นหา model ตรงเป๊ะ (เดิม)
app.get("/api/products/model/:modelname", async (req, res) => {
    try {
        const products = await Product.find({ model: req.params.modelname });
        res.json(products);
    } catch (e) {
        res.status(500).json({ error: "Fetch by model failed", details: e.message });
    }
});

// -----------------------------------------------------
// PROJECT & BOQ (คงของเดิม, ใส่ try/catch เพิ่ม)
// -----------------------------------------------------
app.post("/api/projects", async (req, res) => {
    try {
        const newProject = new Project(req.body);
        await newProject.save();
        res.json({ message: "✅ Project Added", data: newProject });
    } catch (e) {
        res.status(400).json({ error: "Create project failed", details: e.message });
    }
});

app.get("/api/boq", async (req, res) => {
    try {
        const boqList = await BOQ.find().populate("project_id").populate("product_id");
        res.json(boqList);
    } catch (e) {
        res.status(500).json({ error: "Fetch BOQ failed", details: e.message });
    }
});

app.post("/api/boq", async (req, res) => {
    try {
        const newBOQ = new BOQ(req.body);
        await newBOQ.save();
        res.json({ message: "✅ BOQ Added", data: newBOQ });
    } catch (e) {
        res.status(400).json({ error: "Create BOQ failed", details: e.message });
    }
});

// ---- Start server ----
app.listen(PORT, "0.0.0.0", () =>
    console.log(`🚀 Server running on http://0.0.0.0:${PORT}`)
);

