# eBalbharati Textbook Downloader

An automated scraper and downloader designed to dynamically filter and batch-download eBalbharati textbooks matching customized criteria (Standard, Medium, and Subjects) from the Maharashtra State Board library.

---

## 🛠️ Technology Stack
* **Language/Platform:** Node.js (ES Modules)
* **Zero Dependencies:** Uses only native Node.js APIs (such as built-in `fetch`, `URLSearchParams`, and standard regular expressions). Bypasses package registry issues, proxy settings, or local installation limits completely.

---

## 🚀 How It Works
The script handles the complex ASP.NET WebForms AJAX state machine natively:
1. Opens the home library to gather server-side session cookies and validation keys (`__VIEWSTATE`, `__VIEWSTATEGENERATOR`, `__EVENTVALIDATION`).
2. Issues an AJAX POST postback mimicking the website's layout filter (`upBtn`), targeting specific checkboxes for Classes, Mediums, and Subjects.
3. Iteratively navigates page pagination sequential updates (`upMain`) to collect the download URLs of all matching items.
4. Streams PDFs sequentially and saves them locally under clean titles to a configured destination (default: `D:\Textbooks`).

---

## ⚙️ Setup and Installation

### Prerequisites
* [Node.js](https://nodejs.org/) (v18.0.0 or higher recommended for native `fetch` support)

### 1. Place the files in your project directory
Ensure you have the following files in the project root:
* `index.js`
* `package.json`
* `.gitignore`
* `README.md`

### 2. Run the script
Because this project uses 100% native Node.js APIs, **there is no need to run `npm install`**. You can run the script directly:
```bash
npm start
```

---

## 🌐 Uploading to GitHub

To upload this code to your GitHub account:

### 1. Initialize Git Repository
In your terminal, navigate to the project directory and run:
```bash
git init
git add .
git commit -m "Initial commit: Zero-dependency eBalbharati Downloader"
```

### 2. Create Repository on GitHub
1. Log in to [GitHub](https://github.com/).
2. Click **New** (or the **+** icon in the upper-right corner) to create a new repository.
3. Give it a name, e.g., `ebalbharati-downloader`.
4. Leave "Add README", "Add .gitignore", and "Choose a license" **unchecked** (we have already created these).
5. Click **Create repository**.

### 3. Link Local Repository and Push
Copy the commands shown on GitHub under **"…or push an existing repository from the command line"** and paste them into your terminal:
```bash
# Rename branch to main
git branch -M main

# Link your local repo to GitHub (replace with your actual GitHub URL)
git remote add origin https://github.com/YOUR_USERNAME/ebalbharati-downloader.git

# Push the code
git push -u origin main
```
