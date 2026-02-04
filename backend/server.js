// backend/index.js
import express from 'express';
import cors from 'cors';
import 'dotenv/config';
import { createClient } from '@supabase/supabase-js';
import { PrismaClient } from './generated/prisma/index.js';
import { z } from 'zod';
import { GoogleGenerativeAI } from "@google/generative-ai"; // --- NEW ---

const app = express();
const PORT = 3001;

const prisma = new PrismaClient();

// --- NEW: Initialize Gemini AI Client ---
const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
const model = genAI.getGenerativeModel({ model: "gemini-2.0-flash" });

// Initialize Supabase Client
const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_ANON_KEY
);

app.use(cors());
app.use(express.json());

// --- Root Route ---
app.get('/', (req, res) => {
  res.status(200).json({ message: 'StudySync Backend is running!', status: 'ok' });
});

// --- Zod Schemas for Validation ---
const registerSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6, "Password must be at least 6 characters long"),
  username: z.string().min(3, "Username must be at least 3 characters long"),
});

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1, "Password cannot be empty"),
});

// --- API ROUTES ---

// 1. Register a new user
app.post('/register', async (req, res) => {
  try {
    const { email, password, username } = registerSchema.parse(req.body);

    const { data: authData, error: authError } = await supabase.auth.signUp({
      email,
      password,
    });

    if (authError) {
      return res.status(409).json({ error: authError.message });
    }
    if (!authData.user) {
      throw new Error('Registration failed, no user returned from Supabase.');
    }

    const profile = await prisma.profile.create({
      data: {
        id: authData.user.id,
        email,
        username,
      },
    });

    res.status(201).json({ 
      message: 'User registered successfully. Please check your email to confirm.', 
      user: authData.user, 
      profile 
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({ error: error.errors });
    }
    console.error('Registration Error:', error.message);
    if (error.code === 'P2002') {
      return res.status(409).json({ error: 'A user with this email or username already exists.' });
    }
    res.status(500).json({ error: 'An internal server error occurred.' });
  }
});

// 2. Login a user
app.post('/login', async (req, res) => {
  try {
    const { email, password } = loginSchema.parse(req.body);

    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (error) {
      return res.status(401).json({ error: "Invalid login credentials." });
    }

    res.status(200).json(data);
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({ error: error.errors });
    }
    console.error('Login Error:', error.message);
    res.status(500).json({ error: 'An internal server error occurred.' });
  }
});

// 3. Get a user's profile
app.get('/profile/:id', async (req, res) => {
  const { id } = req.params;

  try {
    const profile = await prisma.profile.findUnique({
      where: { id },
    });

    if (!profile) {
      return res.status(404).json({ error: 'Profile not found.' });
    }
    res.status(200).json(profile);
  } catch (error) {
    console.error('Get Profile Error:', error.message);
    res.status(500).json({ error: 'An internal server error occurred.' });
  }
});
// --- Zod Schema for Plan Creation ---
const createPlanSchema = z.object({
  topics: z.array(z.string()).min(1, "At least one topic is required."),
  duration: z.string().min(3, "Duration is required."),
  userId: z.string().uuid("Invalid user ID format."),
});

// 4. Create a new study plan (Refactored and Hardened)
app.post('/create-plan', async (req, res) => {
  try {
    // 1. Validate request body with Zod
    const { topics, duration, userId } = createPlanSchema.parse(req.body);

    // 2. Verify that the user exists before making an AI call
    const userExists = await prisma.profile.findUnique({ where: { id: userId } });
    if (!userExists) {
      return res.status(404).json({ error: "User profile not found. Cannot create a plan." });
    }

    // 3. Craft the prompt for Gemini
    const prompt = `
      You are an expert study planner. Create a detailed study plan for a student who wants to learn the following topics: ${topics.join(", ")}.
      The student has ${duration} to study.
      Generate a structured study plan in a valid JSON format. Do not include any text or markdown formatting before or after the JSON object.
      The JSON object must have a "title" (string) and a "weekly_plan" (array).
      Each week in "weekly_plan" must contain a "week" (number) and a "daily_schedule" (array).
      Each object in "daily_schedule" must have a "day" (string), "topic" (string), and "tasks" (array).
      Each task in "tasks" must have a "description" (string) and a "resources" (array of objects with "title" and "url" keys).
    `;

    // 4. Call the Gemini API
    const result = await model.generateContent(prompt);
    const response = result.response;
    let planContent;

    // 5. Safely parse the JSON response
    try {
      const jsonText = response.text().replace(/```json/g, '').replace(/```/g, '').trim();
      planContent = JSON.parse(jsonText);
    } catch (parseError) {
      console.error("JSON Parsing Error from Gemini:", parseError);
      return res.status(502).json({ error: "Failed to parse the study plan from the AI. The response was not valid JSON." });
    }

    // 6. Validate the structure of the AI's JSON response
    if (!planContent.title || !planContent.weekly_plan) {
        return res.status(502).json({ error: "The AI response was missing required fields (title or weekly_plan)." });
    }

    // 7. Save the validated plan to the database
    const savedPlan = await prisma.studyPlan.create({
      data: {
        title: planContent.title,
        topics: topics,
        content: planContent,
        profileId: userId,
      },
    });

    res.status(201).json(savedPlan);

  } catch (error) {
    // Handle Zod validation errors
    if (error instanceof z.ZodError) {
      return res.status(400).json({ error: "Invalid request body.", details: error.errors });
    }
    // Handle Prisma foreign key constraint errors as a fallback
    if (error.code === 'P2003') {
        return res.status(404).json({ error: "User profile not found. Cannot create a plan." });
    }
    console.error("Error generating or saving study plan:", error);
    res.status(500).json({ error: "An internal server error occurred while creating the plan." });
  }
});

// 5. Get all study plans for a user
app.get('/study-plans/:userId', async (req, res) => {
    const { userId } = req.params;
    try {
        const plans = await prisma.studyPlan.findMany({
            where: { profileId: userId },
            orderBy: { createdAt: 'desc' }
        });
        res.status(200).json(plans);
    } catch (error) {
        console.error("Error fetching study plans:", error);
        res.status(500).json({ error: "Failed to fetch study plans." });
    }
});

// 6. Get a single study plan by its ID
app.get('/study-plan/:planId', async (req, res) => {
    const { planId } = req.params;
    try {
        const plan = await prisma.studyPlan.findUnique({
            where: { id: planId },
        });

        if (!plan) {
            return res.status(404).json({ error: 'Study plan not found.' });
        }

        res.status(200).json(plan);
    } catch (error) {
        console.error("Error fetching single study plan:", error);
        res.status(500).json({ error: "Failed to fetch study plan." });
    }
});

// 7. Generate an assessment for a study plan
app.post('/generate-assessment', async (req, res) => {
    const { planId } = req.body;
    if (!planId) return res.status(400).json({ error: 'planId is required.' });

    try {
        const plan = await prisma.studyPlan.findUnique({ where: { id: planId } });
        if (!plan) return res.status(404).json({ error: 'Study plan not found.' });

        const prompt = `
            You are an expert quiz creator. Based on the topics "${plan.topics.join(", ")}", generate a 10-question multiple-choice quiz.
            Return a valid JSON object only. Do not include any text or markdown formatting before or after the JSON.
            The JSON object must have a "title" and a "questions" array.
            Each object in the "questions" array must have a "question" (string), an "options" (array of 4 strings), and a "correctAnswerIndex" (number 0-3).
        `;

        const result = await model.generateContent(prompt);
        const response = result.response;
        const jsonText = response.text().replace(/```json/g, '').replace(/```/g, '').trim();
        const quizContent = JSON.parse(jsonText);
        
        res.status(200).json(quizContent);

    } catch (error) {
        console.error("Error generating assessment:", error);
        res.status(500).json({ error: "Failed to generate assessment." });
    }
});

// 8. Submit an assessment and save the score
app.post('/submit-assessment', async (req, res) => {
    const { score, userId, planId } = req.body;

    if (score === undefined || !userId || !planId) {
        return res.status(400).json({ error: 'score, userId, and planId are required.' });
    }

    try {
        const savedAssessment = await prisma.assessment.create({
            data: {
                score: score,
                profileId: userId,
                studyPlanId: planId,
            }
        });
        res.status(201).json(savedAssessment);
    } catch (error) {
        console.error("Error saving assessment:", error);
        res.status(500).json({ error: "Failed to save assessment." });
    }
});

// 9. Get or create a schedule for a specific date
app.post('/schedule', async (req, res) => {
    const { userId, date } = req.body; // date should be in ISO format like "2025-10-15T00:00:00.000Z"
    
    try {
        let schedule = await prisma.schedule.findFirst({
            where: { profileId: userId, date: new Date(date) },
            include: { tasks: { orderBy: { createdAt: 'asc' } } }
        });

        if (!schedule) {
            schedule = await prisma.schedule.create({
                data: {
                    profileId: userId,
                    date: new Date(date)
                },
                include: { tasks: true }
            });
        }
        res.status(200).json(schedule);
    } catch (error) {
        console.error("Error fetching/creating schedule:", error);
        res.status(500).json({ error: "Failed to handle schedule." });
    }
});

// 10. Add a new task to a schedule
app.post('/tasks', async (req, res) => {
    const { scheduleId, title } = req.body;
    try {
        const task = await prisma.task.create({
            data: { scheduleId, title }
        });
        res.status(201).json(task);
    } catch (error) {
        console.error("Error creating task:", error);
        res.status(500).json({ error: "Failed to create task." });
    }
});

// 11. Update a task (e.g., mark as complete)
app.patch('/tasks/:taskId', async (req, res) => {
    const { taskId } = req.params;
    const { isCompleted } = req.body;
    try {
        const updatedTask = await prisma.task.update({
            where: { id: taskId },
            data: { isCompleted }
        });
        res.status(200).json(updatedTask);
    } catch (error) {
        console.error("Error updating task:", error);
        res.status(500).json({ error: "Failed to update task." });
    }
});

// 12. Delete a task
app.delete('/tasks/:taskId', async (req, res) => {
    const { taskId } = req.params;
    try {
        await prisma.task.delete({
            where: { id: taskId }
        });
        res.status(204).send(); // No content
    } catch (error) {
        console.error("Error deleting task:", error);
        res.status(500).json({ error: "Failed to delete task." });
    }
});

// 13. Get all performance data for a user
app.get('/performance/:userId', async (req, res) => {
    const { userId } = req.params;
    try {
        // Fetch profile, plans, and assessments in parallel for efficiency
        const [profile, plans, assessments] = await Promise.all([
            prisma.profile.findUnique({ where: { id: userId } }),
            prisma.studyPlan.findMany({ where: { profileId: userId } }),
            prisma.assessment.findMany({
                where: { profileId: userId },
                orderBy: { createdAt: 'asc' }, // Order by date for charting
                include: { studyPlan: { select: { title: true } } } // Include plan title
            }),
        ]);

        if (!profile) {
            return res.status(404).json({ error: 'User profile not found.' });
        }

        res.status(200).json({ profile, plans, assessments });
    } catch (error) {
        console.error("Error fetching performance data:", error);
        res.status(500).json({ error: "Failed to fetch performance data." });
    }
});

// 14. Delete a study plan and its related assessments
app.delete('/study-plan/:planId', async (req, res) => {
    const { planId } = req.params;
    try {
        // Prisma's transactional API ensures both operations succeed or neither do.
        await prisma.$transaction(async (tx) => {
            // Step 1: Delete all assessments related to the plan
            await tx.assessment.deleteMany({
                where: { studyPlanId: planId },
            });

            // Step 2: Delete the plan itself
            await tx.studyPlan.delete({
                where: { id: planId },
            });
        });
        
        res.status(204).send(); // Success, no content
    } catch (error) {
        console.error("Error deleting study plan:", error);
        res.status(500).json({ error: "Failed to delete study plan." });
    }
});

// 15. Import tasks from a study plan into the user's schedule
app.post('/import-plan', async (req, res) => {
    const { planId, userId, startDate } = req.body;
    if (!planId || !userId || !startDate) {
        return res.status(400).json({ error: 'planId, userId, and startDate are required.' });
    }

    try {
        const plan = await prisma.studyPlan.findUnique({ where: { id: planId } });
        if (!plan) return res.status(404).json({ error: 'Study plan not found.' });

        const planContent = plan.content;
        const tasksToCreate = [];
        let currentDate = new Date(startDate);

        // Iterate through the AI-generated plan's weeks and days
        for (const week of planContent.weekly_plan) {
            for (const day of week.daily_schedule) {
                // Find or create a schedule for the calculated date
                const schedule = await prisma.schedule.upsert({
                    where: { profileId_date: { profileId: userId, date: currentDate } },
                    update: {},
                    create: { profileId: userId, date: currentDate },
                });

                // Prepare tasks for this day to be created
                for (const task of day.tasks) {
                    tasksToCreate.push({
                        title: task.description, // Use the AI description as the task title
                        scheduleId: schedule.id,
                        isAiGenerated: true, // Mark this task as from the AI
                    });
                }
                
                // Move to the next day for the next iteration
                currentDate.setDate(currentDate.getDate() + 1);
            }
        }

        // Create all the tasks in a single, efficient database transaction
        if (tasksToCreate.length > 0) {
            await prisma.task.createMany({
                data: tasksToCreate,
            });
        }

        res.status(200).json({ message: `${tasksToCreate.length} tasks imported successfully!` });

    } catch (error) {
        console.error("Error importing plan:", error);
        res.status(500).json({ error: "Failed to import plan." });
    }
});

app.listen(PORT, () => {
  console.log(`🚀 Server running on http://localhost:${PORT}`);
});