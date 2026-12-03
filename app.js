const express = require("express");
const pool = require("./db");

const app = express();
const port = process.env.PORT || 3000;

app.use(express.json());

async function setupDatabase() {
    try {
        // 1. Полностью удаляем старую таблицу (от самолетов) со всеми её колонками
        await pool.query(`DROP TABLE IF EXISTS "Products" CASCADE;`);
        await pool.query(`DROP TABLE IF EXISTS "Flights" CASCADE;`);
        await pool.query(`DROP TABLE IF EXISTS "flights" CASCADE;`);

        // 2. Создаем новую чистую таблицу Products с идеальной структурой
        await pool.query(`
            CREATE TABLE "Products" (
                "Id" SERIAL PRIMARY KEY,
                "Name" VARCHAR(255) NOT NULL,
                "Category" VARCHAR(100) NOT NULL,
                "Price" DECIMAL(10,2) NOT NULL,
                "IsAvailable" BOOLEAN DEFAULT true,
                "CreatedAt" TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                "Description" TEXT
            );
        `);

        console.log(" Старая таблица удалена. Новая таблица Products успешно создана!");
    } catch (error) {
        console.error(" Ошибка при подготовке базы данных:", error.message);
    }
}

// Запускаем подготовку базы перед стартом сервера
setupDatabase();

// ==========================================
// МАРШРУТЫ (БЛОК 2)
// ==========================================

app.get("/", (req, res) => {
    res.send("Express работает!");
});

app.get("/api/info", (req, res) => {
    res.json({
        application: "Web Technologies",
        technology: "Node.js + Express",
        database: "PostgreSQL"
    });
});

app.post("/api/test", (req, res) => {
    res.json({
        message: "Данные получены",
        data: req.body
    });
});

// ==========================================
// ПРОВЕРКА БД (БЛОК 3)
// ==========================================

app.get("/api/db-test", async (req, res) => {
    try {
        const result = await pool.query("SELECT NOW() AS current_time");
        res.json(result.rows[0]);
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: "Ошибка подключения к базе данных" });
    }
});

// ==========================================
// CRUD API (БЛОК 4)
// ==========================================

// Получить список товаров
app.get("/api/products", async (req, res) => {
    try {
        const result = await pool.query(`
            SELECT "Id", "Name", "Category", "Price", "IsAvailable", "CreatedAt", "Description"
            FROM "Products"
            ORDER BY "Id"
        `);
        res.json(result.rows);
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: "Ошибка получения товаров" });
    }
});

// Поиск товаров (Обязательно ДО маршрута /:id)
app.get("/api/products/search", async (req, res) => {
    try {
        const name = req.query.name || "";
        const result = await pool.query(
            `SELECT * FROM "Products"
             WHERE "Name" ILIKE $1
             ORDER BY "Id"`,
            [`%${name}%`]
        );
        res.json(result.rows);
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: "Ошибка поиска" });
    }
});

// Получить товар по ID
app.get("/api/products/:id", async (req, res) => {
    try {
        const id = Number(req.params.id);
        const result = await pool.query(
            `SELECT "Id", "Name", "Category", "Price", "IsAvailable", "CreatedAt", "Description"
             FROM "Products"
             WHERE "Id" = $1`,
            [id]
        );
        if (result.rows.length === 0) {
            return res.status(404).json({ error: "Товар не найден" });
        }
        res.json(result.rows[0]);
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: "Ошибка получения товара" });
    }
});

// Создать товар (с валидацией)
app.post("/api/products", async (req, res) => {
    try {
        const { name, category, price, isAvailable, description } = req.body;

        if (!name || !category || price === undefined) {
            return res.status(400).json({ error: "Некорректные данные товара" });
        }

        const result = await pool.query(
            `INSERT INTO "Products"
                ("Name", "Category", "Price", "IsAvailable", "Description")
             VALUES ($1, $2, $3, $4, $5)
             RETURNING *`,
            [name, category, price, isAvailable, description]
        );

        res.status(201).json(result.rows[0]);
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: "Ошибка создания товара" });
    }
});

// Изменить товар
app.put("/api/products/:id", async (req, res) => {
    try {
        const id = Number(req.params.id);
        const { name, category, price, isAvailable, description } = req.body;

        const result = await pool.query(
            `UPDATE "Products"
             SET "Name" = $1,
                 "Category" = $2,
                 "Price" = $3,
                 "IsAvailable" = $4,
                 "Description" = $5
             WHERE "Id" = $6
             RETURNING *`,
            [name, category, price, isAvailable, description, id]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({ error: "Товар не найден" });
        }

        res.json(result.rows[0]);
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: "Ошибка изменения товара" });
    }
});

// Удалить товар
app.delete("/api/products/:id", async (req, res) => {
    try {
        const id = Number(req.params.id);

        const result = await pool.query(
            `DELETE FROM "Products" WHERE "Id" = $1 RETURNING *`,
            [id]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({ error: "Товар не найден" });
        }

        res.json({
            message: "Товар удалён",
            product: result.rows[0]
        });
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: "Ошибка удаления товара" });
    }
});

// ==========================================
// ОБРАБОТКА ОШИБОК (БЛОК 5)
// ==========================================

app.use((req, res) => {
    res.status(404).json({ error: "Маршрут не найден" });
});

// ==========================================
// ЗАПУСК СЕРВЕРА
// ==========================================

app.listen(port, "0.0.0.0", () => {
    console.log(`Server started on port ${port}`);
});