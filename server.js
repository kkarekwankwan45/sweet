require("dotenv").config();
const express = require("express");
const mongoose = require("mongoose");
const path = require("path");

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());
app.use(express.static(path.join(__dirname, "public")));

mongoose
  .connect(process.env.MONGODB_URI)
  .then(() => console.log("✅ เชื่อมต่อ MongoDB สำเร็จ"))
  .catch((err) => console.error("❌ เชื่อมต่อ MongoDB ไม่สำเร็จ:", err));

const taskSchema = new mongoose.Schema(
  {
    title: { type: String, required: true },
    deadline: { type: String, required: true },
    difficulty: { type: Number, default: 2 },
    progress: { type: Number, default: 0 },
    done: { type: Boolean, default: false },
  },
  { timestamps: true },
);

const Task = mongoose.model("Task", taskSchema);

// ดึงงานทั้งหมด
app.get("/api/tasks", async (req, res) => {
  try {
    const tasks = await Task.find();
    res.json(tasks);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// เพิ่มงานใหม่ (รองรับทั้งงานเดียวและหลายงานตอนกดปุ่มตัวอย่าง)
app.post("/api/tasks", async (req, res) => {
  try {
    const result = Array.isArray(req.body)
      ? await Task.insertMany(req.body)
      : await Task.create(req.body);
    res.status(201).json(result);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// อัปเดตความคืบหน้า หรือ สถานะเสร็จแล้ว
app.patch("/api/tasks/:id", async (req, res) => {
  try {
    const updated = await Task.findByIdAndUpdate(req.params.id, req.body, {
      new: true,
    });
    res.json(updated);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// ลบงานที่เสร็จแล้วทั้งหมด
app.delete("/api/tasks/done", async (req, res) => {
  try {
    await Task.deleteMany({ done: true });
    res.json({ message: "ล้างงานที่เสร็จแล้วเรียบร้อย" });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ลบงานรายชิ้น
app.delete("/api/tasks/:id", async (req, res) => {
  try {
    await Task.findByIdAndDelete(req.params.id);
    res.json({ message: "ลบงานเรียบร้อย" });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.listen(PORT, () => {
  console.log(`🚀 Server กำลังทำงานที่ http://localhost:${PORT}`);
});
