
/* ==========================================
   ATTENDEASE - ATTENDANCE MANAGEMENT SYSTEM
========================================== */

const STORAGE_STUDENTS = "attendease_students";
const STORAGE_ATTENDANCE = "attendease_attendance";

let students = JSON.parse(localStorage.getItem(STORAGE_STUDENTS)) || [];
let attendance = JSON.parse(localStorage.getItem(STORAGE_ATTENDANCE)) || [];

function getToday() {
    const d = new Date();
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
}

const today = getToday();

document.getElementById("today-date").textContent =
    new Date().toLocaleDateString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric"
    });

document.getElementById("attendance-date").value = today;
document.getElementById("records-date").value = today;

// Storage
function saveData() {
    localStorage.setItem(STORAGE_STUDENTS, JSON.stringify(students));
    localStorage.setItem(STORAGE_ATTENDANCE, JSON.stringify(attendance));
}

// Safe HTML display
function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, char => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    }[char]));
}

// CSV escaping
function csvEscape(value) {
    return '"' + String(value ?? "").replace(/"/g, '""') + '"';
}

// Download CSV
function downloadCSV(filename, rows) {
    const csv = rows.map(row =>
        row.map(csvEscape).join(",")
    ).join("\r\n");

    const blob = new Blob(["\uFEFF" + csv], {
        type: "text/csv;charset=utf-8;"
    });

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = filename;

    document.body.appendChild(link);
    link.click();
    link.remove();

    setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// Navigation
const pageTitles = {
    dashboard: "Dashboard",
    students: "Students",
    "import-data": "Import Student Data",
    attendance: "Mark Attendance",
    records: "Attendance Records",
    analysis: "Attendance Analysis"
};

function showPage(pageId) {
    document.querySelectorAll(".page").forEach(page => {
        page.classList.remove("active");
    });

    const selectedPage = document.getElementById(pageId);

    if (!selectedPage) return;

    selectedPage.classList.add("active");

    document.querySelectorAll(".nav-btn").forEach(btn => {
        btn.classList.toggle("active", btn.dataset.page === pageId);
    });

    document.getElementById("page-title").textContent =
        pageTitles[pageId] || "Dashboard";

    if (pageId === "dashboard") renderDashboard();
    if (pageId === "students") renderStudents();
    if (pageId === "import-data") renderImportPreview();
    if (pageId === "attendance") renderAttendance();
    if (pageId === "records") renderRecords();
    if (pageId === "analysis") renderAnalysis();
}

document.querySelectorAll(".nav-btn").forEach(btn => {
    btn.addEventListener("click", () => showPage(btn.dataset.page));
});

// Student modal
function openStudentModal(id = null) {
    document.getElementById("student-form").reset();
    document.getElementById("edit-id").value = id || "";

    if (id) {
        const student = students.find(s => s.id === id);
        if (!student) return;

        document.getElementById("modal-title").textContent = "Edit Student";
        document.getElementById("roll-number").value = student.roll;
        document.getElementById("student-name").value = student.name;
        document.getElementById("student-email").value = student.email;
        document.getElementById("student-class").value = student.className;
    } else {
        document.getElementById("modal-title").textContent = "Add New Student";
    }

    document.getElementById("student-modal").classList.add("show");
}

function closeStudentModal() {
    document.getElementById("student-modal").classList.remove("show");
}

// Student form
document.getElementById("student-form").addEventListener("submit", function(e) {
    e.preventDefault();

    const id = document.getElementById("edit-id").value;
    const roll = document.getElementById("roll-number").value.trim();
    const name = document.getElementById("student-name").value.trim();
    const email = document.getElementById("student-email").value.trim();
    const className = document.getElementById("student-class").value.trim();

    const duplicate = students.some(s =>
        s.roll.toLowerCase() === roll.toLowerCase() && s.id !== id
    );

    if (duplicate) {
        alert("This roll number already exists.");
        return;
    }

    if (id) {
        const student = students.find(s => s.id === id);
        if (!student) return;

        student.roll = roll;
        student.name = name;
        student.email = email;
        student.className = className;

        alert("Student updated successfully!");
    } else {
        students.push({
            id: createId(),
            roll,
            name,
            email,
            className
        });

        alert("Student added successfully!");
    }

    saveData();
    closeStudentModal();
    renderAll();
});

function createId() {
    return Date.now().toString() +
        Math.random().toString(36).slice(2);
}

// Student table
function renderStudents() {
    const search = document.getElementById("student-search")
        .value.toLowerCase().trim();

    const filtered = students.filter(s =>
        s.name.toLowerCase().includes(search) ||
        s.roll.toLowerCase().includes(search) ||
        s.className.toLowerCase().includes(search)
    );

    const table = document.getElementById("students-table");

    if (!filtered.length) {
        table.innerHTML = `<tr><td colspan="5">No students found.</td></tr>`;
        return;
    }

    table.innerHTML = filtered.map(s => `
        <tr>
            <td>${escapeHTML(s.roll)}</td>
            <td><strong>${escapeHTML(s.name)}</strong></td>
            <td>${escapeHTML(s.email)}</td>
            <td>${escapeHTML(s.className)}</td>
            <td>
                <button class="action-btn"
                    onclick="openStudentModal('${s.id}')">Edit</button>
                <button class="action-btn delete-btn"
                    onclick="deleteStudent('${s.id}')">Delete</button>
            </td>
        </tr>
    `).join("");
}

// Delete student
function deleteStudent(id) {
    const student = students.find(s => s.id === id);
    if (!student) return;

    if (confirm(`Delete ${student.name} and their attendance history?`)) {
        students = students.filter(s => s.id !== id);
        attendance = attendance.filter(a => a.studentId !== id);

        saveData();
        renderAll();
    }
}

// Status lookup
function getStatus(studentId, date) {
    const record = attendance.find(
        a => a.studentId === studentId && a.date === date
    );

    return record ? record.status : "NotMarked";
}

// Attendance table
function renderAttendance() {
    const date = document.getElementById("attendance-date").value;
    const search = document.getElementById("attendance-search")
        .value.toLowerCase().trim();

    const filtered = students.filter(s =>
        s.name.toLowerCase().includes(search) ||
        s.roll.toLowerCase().includes(search) ||
        s.className.toLowerCase().includes(search)
    );

    const table = document.getElementById("attendance-table");

    if (!filtered.length) {
        table.innerHTML = `<tr><td colspan="4">No students found. Import or add students.</td></tr>`;
        return;
    }

    table.innerHTML = filtered.map(s => {
        const status = getStatus(s.id, date);

        return `
            <tr>
                <td>${escapeHTML(s.roll)}</td>
                <td><strong>${escapeHTML(s.name)}</strong></td>
                <td>${escapeHTML(s.className)}</td>
                <td>
                    <select class="status-select" id="status-${s.id}">
                        <option value="Present"
                            ${status === "Present" ? "selected" : ""}>
                            Present
                        </option>
                        <option value="Absent"
                            ${status === "Absent" ? "selected" : ""}>
                            Absent
                        </option>
                        <option value="Late"
                            ${status === "Late" ? "selected" : ""}>
                            Late
                        </option>
                    </select>
                </td>
            </tr>
        `;
    }).join("");
}

// Mark all visible students
function markAll(status) {
    document.querySelectorAll("#attendance-table .status-select")
        .forEach(select => {
            select.value = status;
        });
}

// Save attendance
function saveAttendance() {
    const date = document.getElementById("attendance-date").value;

    if (!date) {
        alert("Please select an attendance date.");
        return;
    }

    if (!students.length) {
        alert("Please add or import students first.");
        return;
    }

    const visibleSelects =
        document.querySelectorAll("#attendance-table .status-select");

    if (!visibleSelects.length) {
        alert("No visible students to mark.");
        return;
    }

    visibleSelects.forEach(select => {
        const studentId = select.id.replace("status-", "");
        const status = select.value;

        const existing = attendance.find(
            a => a.studentId === studentId && a.date === date
        );

        if (existing) {
            existing.status = status;
        } else {
            attendance.push({
                studentId,
                date,
                status
            });
        }
    });

    saveData();
    renderAll();

    alert("Attendance saved successfully!");
}

// Dashboard
function renderDashboard() {
    const date = getToday();

    const present = students.filter(
        s => getStatus(s.id, date) === "Present"
    ).length;

    const absent = students.filter(
        s => getStatus(s.id, date) === "Absent"
    ).length;

    const late = students.filter(
        s => getStatus(s.id, date) === "Late"
    ).length;

    const marked = present + absent + late;

    const rate = marked
        ? Math.round((present + late) / marked * 100)
        : 0;

    document.getElementById("total-students").textContent = students.length;
    document.getElementById("total-present").textContent = present;
    document.getElementById("total-absent").textContent = absent;
    document.getElementById("attendance-rate").textContent = rate + "%";

    const table = document.getElementById("dashboard-table");

    if (!students.length) {
        table.innerHTML = `<tr><td colspan="4">No students available. Import a dataset.</td></tr>`;
        return;
    }

    table.innerHTML = students.map(s => {
        const status = getStatus(s.id, date);

        return `
            <tr>
                <td>${escapeHTML(s.roll)}</td>
                <td><strong>${escapeHTML(s.name)}</strong></td>
                <td>${escapeHTML(s.className)}</td>
                <td>
                    <span class="status ${status}">
                        ${status === "NotMarked" ? "Not Marked" : status}
                    </span>
                </td>
            </tr>
        `;
    }).join("");
}

// Attendance records
function renderRecords() {
    const date = document.getElementById("records-date").value;
    const filter = document.getElementById("records-filter").value;

    let records = attendance.filter(a => a.date === date);

    if (filter !== "All") {
        records = records.filter(a => a.status === filter);
    }

    const table = document.getElementById("records-table");

    if (!records.length) {
        table.innerHTML = `<tr><td colspan="5">No records found for this date.</td></tr>`;
        return;
    }

    table.innerHTML = records.map(a => {
        const student = students.find(s => s.id === a.studentId);
        if (!student) return "";

        return `
            <tr>
                <td>${escapeHTML(a.date)}</td>
                <td>${escapeHTML(student.roll)}</td>
                <td><strong>${escapeHTML(student.name)}</strong></td>
                <td>${escapeHTML(student.className)}</td>
                <td>
                    <span class="status ${a.status}">
                        ${escapeHTML(a.status)}
                    </span>
                </td>
            </tr>
        `;
    }).join("");
}

// Export attendance records
function exportCSV() {
    const date = document.getElementById("records-date").value;
    const filter = document.getElementById("records-filter").value;

    let records = attendance.filter(a => a.date === date);

    if (filter !== "All") {
        records = records.filter(a => a.status === filter);
    }

    if (!records.length) {
        alert("No records to export.");
        return;
    }

    const rows = [
        ["Date", "Roll Number", "Student Name", "Class", "Status"]
    ];

    records.forEach(a => {
        const student = students.find(s => s.id === a.studentId);

        if (student) {
            rows.push([
                a.date,
                student.roll,
                student.name,
                student.className,
                a.status
            ]);
        }
    });

    downloadCSV(`Attendance_${date}.csv`, rows);
}

// Normalize column names for file import
function normalizeKey(key) {
    return String(key || "")
        .toLowerCase()
        .trim()
        .replace(/[\s_-]+/g, "");
}

// Sample CSV download
function downloadSampleCSV() {
    const rows = [
        ["Roll Number", "Student Name", "Email", "Class"],
        ["MCA001", "Aarav Sharma", "aarav@example.com", "MCA SY"],
        ["MCA002", "Ananya Patil", "ananya@example.com", "MCA SY"],
        ["MCA003", "Rohan Deshmukh", "rohan@example.com", "MCA SY"],
        ["MCA004", "Priya Kulkarni", "priya@example.com", "MCA SY"],
        ["MCA005", "Neha Joshi", "neha@example.com", "MCA SY"],
        ["MCA006", "Aditya More", "aditya@example.com", "MCA SY"],
        ["MCA007", "Sneha Pawar", "sneha@example.com", "MCA SY"],
        ["MCA008", "Om Jadhav", "om@example.com", "MCA SY"],
        ["MCA009", "Isha Shinde", "isha@example.com", "MCA SY"],
        ["MCA010", "Kunal Chavan", "kunal@example.com", "MCA SY"]
    ];

    downloadCSV("Sample_Student_Dataset.csv", rows);
}

// Load sample students
function loadSampleStudents() {
    const sample = [
        ["MCA001", "Aarav Sharma", "aarav@example.com", "MCA SY"],
        ["MCA002", "Ananya Patil", "ananya@example.com", "MCA SY"],
        ["MCA003", "Rohan Deshmukh", "rohan@example.com", "MCA SY"],
        ["MCA004", "Priya Kulkarni", "priya@example.com", "MCA SY"],
        ["MCA005", "Neha Joshi", "neha@example.com", "MCA SY"],
        ["MCA006", "Aditya More", "aditya@example.com", "MCA SY"],
        ["MCA007", "Sneha Pawar", "sneha@example.com", "MCA SY"],
        ["MCA008", "Om Jadhav", "om@example.com", "MCA SY"],
        ["MCA009", "Isha Shinde", "isha@example.com", "MCA SY"],
        ["MCA010", "Kunal Chavan", "kunal@example.com", "MCA SY"]
    ];

    let added = 0;

    sample.forEach(row => {
        const roll = row[0];

        const exists = students.some(
            s => s.roll.toLowerCase() === roll.toLowerCase()
        );

        if (exists) return;

        students.push({
            id: createId(),
            roll: row[0],
            name: row[1],
            email: row[2],
            className: row[3]
        });

        added++;
    });

    saveData();
    renderAll();
    renderImportPreview();

    alert(added + " sample students added successfully.");
}

// Import CSV or Excel student data
async function importStudents() {
    const fileInput = document.getElementById("student-file");
    const file = fileInput.files[0];

    if (!file) {
        alert("Please select a CSV or Excel file.");
        return;
    }

    if (typeof XLSX === "undefined") {
        alert("Excel library is not loaded. Check your internet connection.");
        return;
    }

    try {
        const data = await file.arrayBuffer();

        const workbook = XLSX.read(data, {
            type: "array"
        });

        const sheet = workbook.Sheets[workbook.SheetNames[0]];

        const rows = XLSX.utils.sheet_to_json(sheet, {
            defval: ""
        });

        if (!rows.length) {
            alert("The selected file is empty.");
            return;
        }

        let added = 0;
        let skipped = 0;

        rows.forEach(row => {
            const normalized = {};

            Object.keys(row).forEach(key => {
                normalized[normalizeKey(key)] =
                    String(row[key]).trim();
            });

            const roll =
                normalized.rollnumber ||
                normalized.rollno ||
                normalized.roll ||
                normalized.studentid ||
                normalized.id;

            const name =
                normalized.studentname ||
                normalized.name ||
                normalized.fullname;

            const email =
                normalized.email ||
                normalized.emailaddress;

            const className =
                normalized.class ||
                normalized.department ||
                normalized.classname ||
                normalized.course;

            if (!roll || !name || !email || !className) {
                skipped++;
                return;
            }

            const exists = students.some(
                s => s.roll.toLowerCase() === roll.toLowerCase()
            );

            if (exists) {
                skipped++;
                return;
            }

            students.push({
                id: createId(),
                roll,
                name,
                email,
                className
            });

            added++;
        });

        saveData();
        renderAll();
        renderImportPreview();

        alert(
            "Import completed!\n" +
            "Students added: " + added + "\n" +
            "Rows skipped: " + skipped
        );

        fileInput.value = "";

    } catch (error) {
        console.error(error);
        alert("Unable to read the file. Please check its format.");
    }
}

// Imported data preview
function renderImportPreview() {
    const table = document.getElementById("import-preview");

    document.getElementById("import-count").textContent =
        students.length + " Students";

    if (!students.length) {
        table.innerHTML =
            `<tr><td colspan="4">No student data imported yet.</td></tr>`;
        return;
    }

    table.innerHTML = students.map(s => `
        <tr>
            <td>${escapeHTML(s.roll)}</td>
            <td><strong>${escapeHTML(s.name)}</strong></td>
            <td>${escapeHTML(s.email)}</td>
            <td>${escapeHTML(s.className)}</td>
        </tr>
    `).join("");
}

// Date-range filtering for analysis
function getFilteredAttendance() {
    const from = document.getElementById("analysis-from").value;
    const to = document.getElementById("analysis-to").value;

    if (from && to && from > to) {
        alert("From Date cannot be later than To Date.");
        return null;
    }

    return attendance.filter(a => {
        if (from && a.date < from) return false;
        if (to && a.date > to) return false;

        return true;
    });
}

// Attendance analysis
function renderAnalysis() {
    const filteredAttendance = getFilteredAttendance();

    if (filteredAttendance === null) return;

    const present = filteredAttendance.filter(
        a => a.status === "Present"
    ).length;

    const absent = filteredAttendance.filter(
        a => a.status === "Absent"
    ).length;

    const late = filteredAttendance.filter(
        a => a.status === "Late"
    ).length;

    const marked = present + absent + late;

    const rate = marked
        ? Math.round((present + late) / marked * 100)
        : 0;

    document.getElementById("analysis-total").textContent =
        students.length;

    document.getElementById("analysis-present").textContent =
        present;

    document.getElementById("analysis-absent").textContent =
        absent;

    document.getElementById("analysis-rate").textContent =
        rate + "%";

    const table = document.getElementById("analysis-table");

    if (!students.length) {
        table.innerHTML =
            `<tr><td colspan="7">Import student data first.</td></tr>`;
        return;
    }

    table.innerHTML = students.map(s => {
        const records = filteredAttendance.filter(
            a => a.studentId === s.id
        );

        const p = records.filter(
            a => a.status === "Present"
        ).length;

        const ab = records.filter(
            a => a.status === "Absent"
        ).length;

        const l = records.filter(
            a => a.status === "Late"
        ).length;

        const total = p + ab + l;

        const percentage = total
            ? Math.round((p + l) / total * 100)
            : 0;

        return `
            <tr>
                <td>${escapeHTML(s.roll)}</td>
                <td><strong>${escapeHTML(s.name)}</strong></td>
                <td>${p}</td>
                <td>${ab}</td>
                <td>${l}</td>
                <td>${total}</td>
                <td class="percentage">${percentage}%</td>
            </tr>
        `;
    }).join("");
}

// Generate demonstration attendance for 7 days
function generateSampleAttendance() {
    if (!students.length) {
        alert("Please import or add students first.");
        return;
    }

    if (!confirm("Generate sample attendance for the last 7 days?")) {
        return;
    }

    let added = 0;

    for (let day = 0; day < 7; day++) {
        const dateObj = new Date();
        dateObj.setDate(dateObj.getDate() - day);

        const year = dateObj.getFullYear();
        const month = String(dateObj.getMonth() + 1).padStart(2, "0");
        const dateDay = String(dateObj.getDate()).padStart(2, "0");

        const date = `${year}-${month}-${dateDay}`;

        students.forEach(student => {
            const exists = attendance.some(
                a => a.studentId === student.id && a.date === date
            );

            if (exists) return;

            const random = Math.random();

            let status;

            if (random < 0.75) {
                status = "Present";
            } else if (random < 0.95) {
                status = "Absent";
            } else {
                status = "Late";
            }

            attendance.push({
                studentId: student.id,
                date,
                status
            });

            added++;
        });
    }

    saveData();
    renderAll();

    alert(added + " sample attendance records generated.");
}

// Export analysis
function exportAnalysisCSV() {
    const filteredAttendance = getFilteredAttendance();

    if (filteredAttendance === null) return;

    const rows = [
        [
            "Roll Number",
            "Student Name",
            "Present",
            "Absent",
            "Late",
            "Total Marked",
            "Attendance Percentage"
        ]
    ];

    students.forEach(s => {
        const records = filteredAttendance.filter(
            a => a.studentId === s.id
        );

        const p = records.filter(
            a => a.status === "Present"
        ).length;

        const ab = records.filter(
            a => a.status === "Absent"
        ).length;

        const l = records.filter(
            a => a.status === "Late"
        ).length;

        const total = p + ab + l;

        const percentage = total
            ? Math.round((p + l) / total * 100)
            : 0;

        rows.push([
            s.roll,
            s.name,
            p,
            ab,
            l,
            total,
            percentage + "%"
        ]);
    });

    downloadCSV("Attendance_Analysis.csv", rows);
}

// Refresh all pages
function renderAll() {
    renderDashboard();
    renderStudents();
    renderAttendance();
    renderRecords();
    renderImportPreview();
    renderAnalysis();
}

// Initialize
renderAll();
