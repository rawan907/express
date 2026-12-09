/* 
   Assignment 3 - Part 1: Node Internals 
   

   1. What is the Node.js Event Loop? 
   
   Answer:
   The Node.js Event Loop is the core mechanism that enables Node.js to perform 
   non-blocking, asynchronous I/O operations despite JavaScript being single-threaded. 
   It continuously monitors the Call Stack and various callback queues, executing 
   callbacks in a specific order across distinct phases (such as Timers, Poll, 
   and Check) whenever the Call Stack becomes empty.

   2. What is Libuv and What Role Does It Play in Node.js? 
   
   Answer:
   Libuv is a multi-platform C library originally developed for Node.js that 
   abstracts away underlying operating system differences. Its primary roles are:
   - Implementing and managing the Event Loop.
   - Providing the Thread Pool to execute heavy asynchronous operations (like 
     file system I/O, DNS lookups, and cryptography) that cannot be handled 
     asynchronously at the OS kernel level.
   - Handling asynchronous networking (TCP/UDP sockets) via native OS mechanisms 
     (epoll on Linux, kqueue on macOS, IOCP on Windows).

   3. How Does Node.js Handle Asynchronous Operations Under the Hood? 
   
   Answer:
   - Delegation: When V8 encounters an async function (e.g., fs.readFile), Node.js 
     offloads it to Libuv along with its callback function.
   - Background Execution: Libuv delegates network tasks directly to the OS kernel, 
     while blocking tasks without native OS async support (fs, crypto, zlib) are 
     assigned to one of Libuv's background worker threads in the Thread Pool.
   - Queuing: Once the background operation completes, its callback is placed into 
     the appropriate Event Queue.
   - Execution: The Event Loop picks up the callback from the queue and pushes it 
     onto the V8 Call Stack to execute once the stack is clear.

   4. What is the Difference Between the Call Stack, Event Queue, and Event Loop in Node.js? 
   
   Answer:
   - Call Stack: A LIFO (Last-In, First-Out) data structure in V8 that tracks currently 
     executing synchronous functions.
   - Event Queue (Callback Queue): FIFO (First-In, First-Out) queues organized by 
     Event Loop phases that store callbacks from completed async operations waiting to run.
   - Event Loop: An infinite loop managed by Libuv that checks if the Call Stack is 
     empty and transfers pending callbacks from the Event Queue to the Call Stack.

   5. What is the Node.js Thread Pool and How to Set the Thread Pool Size? 
   
   Answer:
   The Node.js Thread Pool (managed by Libuv) is a pool of background worker threads 
   (default is 4 threads) used to execute CPU-intensive or blocking I/O tasks 
   (such as fs, crypto, zlib, and dns.lookup) without blocking the main Event Loop.
   How to set the Thread Pool size:
   Set the UV_THREADPOOL_SIZE environment variable (up to 1024):
   - In terminal (Linux/macOS): UV_THREADPOOL_SIZE=8 node index.js
   - In terminal (Windows PowerShell): $env:UV_THREADPOOL_SIZE=8; node index.js
   - Inside JS (at the very top of the file): process.env.UV_THREADPOOL_SIZE = 8;

   6. How Does Node.js Handle Blocking and Non-Blocking Code Execution? 
   
   Answer:
   - Blocking Execution: Synchronous operations run directly on the V8 Call Stack and 
     halt further execution until finished, freezing the Event Loop for all other 
     requests (e.g., fs.readFileSync()).
   - Non-Blocking Execution: Asynchronous operations are offloaded to Libuv (OS kernel 
     or Thread Pool). The main thread continues running subsequent code immediately, 
     and the callback runs later via the Event Loop once complete (e.g., fs.readFile()).

============================================================================ */

/* ============================================================================
   Assignment 3 - Part 2: Simple CRUD Operations Using Express.js
   Setup Instructions:
   1. Run: npm init -y
   2. Run: npm install express
   3. Run: node index.js
============================================================================ */

const express = require("express");
const fs = require("fs");
const path = require("path");

const app = express();
const PORT = 3000;
const USERS_FILE = path.join(__dirname, "users.json");

// Middleware to parse incoming JSON payloads
app.use(express.json());

// Helper function to read users from users.json using fs module
const readUsersFromFile = () => {
  if (!fs.existsSync(USERS_FILE)) {
    fs.writeFileSync(USERS_FILE, JSON.stringify([], null, 2));
    return [];
  }
  const data = fs.readFileSync(USERS_FILE, "utf-8");
  return data ? JSON.parse(data) : [];
};

// Helper function to write users to users.json using fs module
const writeUsersToFile = (users) => {
  fs.writeFileSync(USERS_FILE, JSON.stringify(users, null, 2));
};

// 1. Add a new user (POST /user)
app.post("/user", (req, res) => {
  const { name, age, email } = req.body;
  const users = readUsersFromFile();

  const emailExists = users.some((user) => user.email === email);
  if (emailExists) {
    return res.status(400).json({ message: "Email already exists." });
  }

  const newId = users.length > 0 ? Math.max(...users.map((u) => u.id)) + 1 : 1;
  const newUser = { id: newId, name, age, email };

  users.push(newUser);
  writeUsersToFile(users);

  return res.status(201).json({ message: "User added successfully." });
});

// 2. Update an existing user's name, age, or email by ID (PATCH /user/:id)
app.patch("/user/:id", (req, res) => {
  const id = parseInt(req.params.id, 10);
  const { name, age, email } = req.body;
  const users = readUsersFromFile();

  const userIndex = users.findIndex((user) => user.id === id);
  if (userIndex === -1) {
    return res.status(404).json({ message: "User ID not found." });
  }

  let updatedField = "User";
  if (name !== undefined) {
    users[userIndex].name = name;
    updatedField = "User name";
  }
  if (age !== undefined) {
    users[userIndex].age = age;
    updatedField = "User age";
  }
  if (email !== undefined) {
    const emailExists = users.some((u) => u.email === email && u.id !== id);
    if (emailExists) {
      return res.status(400).json({ message: "Email already exists." });
    }
    users[userIndex].email = email;
    updatedField = "User email";
  }

  writeUsersToFile(users);
  return res
    .status(200)
    .json({ message: `${updatedField} updated successfully.` });
});

// 3. Delete a User by ID from params or body (DELETE /user or DELETE /user/:id)
// Note: Using /user/:id? supports optional params cleanly in Express v4,
// and we also define /user for Express v5 compatibility.
app.delete(["/user", "/user/:id"], (req, res) => {
  const rawId = req.params.id || req.body.id;
  const id = parseInt(rawId, 10);

  if (isNaN(id)) {
    return res.status(400).json({ message: "User ID is required." });
  }

  const users = readUsersFromFile();
  const userIndex = users.findIndex((user) => user.id === id);

  if (userIndex === -1) {
    return res.status(404).json({ message: "User ID not found." });
  }

  users.splice(userIndex, 1);
  writeUsersToFile(users);

  return res.status(200).json({ message: "User deleted successfully." });
});

// 4. Get a user by their name via query parameter (GET /user/getByName?name=...)
// IMPORTANT: Static routes like /getByName and /filter MUST come before /user/:id
app.get("/user/getByName", (req, res) => {
  const { name } = req.query;
  const users = readUsersFromFile();

  const user = users.find(
    (u) => u.name.toLowerCase() === String(name).toLowerCase(),
  );

  if (!user) {
    return res.status(404).json({ message: "User name not found." });
  }

  return res.status(200).json(user);
});

// 6. Filter users by minimum age (GET /user/filter?minAge=...)
app.get("/user/filter", (req, res) => {
  const minAge = parseInt(req.query.minAge, 10);
  const users = readUsersFromFile();

  const filteredUsers = users.filter((u) => u.age >= minAge);

  if (filteredUsers.length === 0) {
    return res.status(404).json({ message: "no user found" });
  }

  return res.status(200).json(filteredUsers);
});

// 5. Get all users from the JSON file (GET /user)
app.get("/user", (req, res) => {
  const users = readUsersFromFile();
  return res.status(200).json(users);
});

// 7. Get User by ID (GET /user/:id)
app.get("/user/:id", (req, res) => {
  const id = parseInt(req.params.id, 10);
  const users = readUsersFromFile();

  const user = users.find((u) => u.id === id);

  if (!user) {
    return res.status(404).json({ message: "User not found." });
  }

  return res.status(200).json(user);
});

app.listen(PORT, () => {
  console.log(`Server is running on http://localhost:${PORT}`);
});
