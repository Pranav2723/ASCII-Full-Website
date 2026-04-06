import { initializeApp } from "https://www.gstatic.com/firebasejs/10.8.1/firebase-app.js";
import { getFirestore, collection, getDocs, query } from "https://www.gstatic.com/firebasejs/10.8.1/firebase-firestore.js";

// Firebase configuration provided by user
const firebaseConfig = {
    apiKey: "AIzaSyCXuP3-yrGF8c1nwQuuewAKJy_SSIi0a3I",
    authDomain: "ascii-full-website.firebaseapp.com",
    projectId: "ascii-full-website",
    storageBucket: "ascii-full-website.firebasestorage.app",
    messagingSenderId: "677808608505",
    appId: "1:677808608505:web:9fdfe11645ea71e56b7e28",
    measurementId: "G-GGJYCSRT7T"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
const db = getFirestore(app);

// Global state
let registrationsData = [];
let filteredData = [];

// DOM Elements
const loadingIndicator = document.getElementById('loadingIndicator');
const dataTable = document.getElementById('dataTable');
const tableHead = document.getElementById('tableHead');
const tableBody = document.getElementById('tableBody');
const emptyState = document.getElementById('emptyState');

const searchFilter = document.getElementById('searchFilter');
const eventFilter = document.getElementById('eventFilter');
const departmentFilter = document.getElementById('departmentFilter');
const yearFilter = document.getElementById('yearFilter');
const genderFilter = document.getElementById('genderFilter');
const applyFiltersBtn = document.getElementById('applyFiltersBtn');
const resetFiltersBtn = document.getElementById('resetFiltersBtn');
const exportExcelBtn = document.getElementById('exportExcelBtn');

// Define columns: Kept Team Name, but bringing back Member No. for individual rows
const columns = [
    { key: "event", label: "Event" },
    { key: "teamName", label: "Team Name" },
    { key: "teamSize", label: "Team Size" },
    { key: "memberIndex", label: "Member No." },
    { key: "fullName", label: "Full Name" },
    { key: "contact", label: "Contact No" },
    { key: "email", label: "Email Address" },
    { key: "department", label: "Department" },
    { key: "year", label: "Year" },
    { key: "gender", label: "Gender" }
];

// Fetch data from Firestore
async function fetchRegistrations() {
    try {
        const q = query(collection(db, "registrations"));
        const querySnapshot = await getDocs(q);
        
        let rawData = [];
        querySnapshot.forEach((doc) => {
            rawData.push({ id: doc.id, ...doc.data() });
        });

        // Flatten data: Back to row after row, but bringing the Team Name along side it!
        registrationsData = [];
        
        rawData.forEach(row => {
            let dateStr = '-';
            if (row.timestamp && row.timestamp.seconds) {
                dateStr = new Date(row.timestamp.seconds * 1000).toLocaleString();
            } else if (typeof row.timestamp === 'string') {
                dateStr = row.timestamp;
            } else if (row.timestamp && row.timestamp.toDate) {
                dateStr = row.timestamp.toDate().toLocaleString();
            }

            if (row.members && Array.isArray(row.members) && row.members.length > 0) {
                row.members.forEach((member, index) => {
                    registrationsData.push({
                        id: row.id,
                        event: row.event || '-',
                        teamName: row.teamName || '-',
                        teamSize: row.teamSize || 1,
                        memberIndex: `Member ${index + 1}`,
                        fullName: member.fullName || '-',
                        contact: member.contact || '-',
                        email: member.email || '-',
                        department: member.department || '-',
                        year: member.year || '-',
                        gender: member.gender || '-',
                        timestamp: dateStr
                    });
                });
            } else {
                // Fallback in case of empty members array
                registrationsData.push({
                    id: row.id,
                    event: row.event || '-',
                    teamName: row.teamName || '-',
                    teamSize: row.teamSize || '-',
                    memberIndex: `-`,
                    fullName: '-',
                    contact: '-',
                    email: '-',
                    department: '-',
                    year: '-',
                    gender: '-',
                    timestamp: dateStr
                });
            }
        });
        
        filteredData = [...registrationsData];

        loadingIndicator.classList.add('hidden');
        renderTable(filteredData);
        
    } catch (error) {
        console.error("Error fetching documents: ", error);
        loadingIndicator.innerText = "Error loading data. Check console for details.";
    }
}

// Render the table
function renderTable(dataToRender) {
    tableHead.innerHTML = '';
    tableBody.innerHTML = '';

    if (dataToRender.length === 0) {
        dataTable.classList.add('hidden');
        emptyState.classList.remove('hidden');
        return;
    }
    
    emptyState.classList.add('hidden');
    dataTable.classList.remove('hidden');

    // Create Headers
    const headerRow = document.createElement('tr');
    columns.forEach(col => {
        const th = document.createElement('th');
        th.textContent = col.label;
        headerRow.appendChild(th);
    });
    tableHead.appendChild(headerRow);

    // Group rows by document entry (Firebase ID) so team members stay bound together
    const groupedByDoc = {};
    dataToRender.forEach(row => {
        if (!groupedByDoc[row.id]) {
            groupedByDoc[row.id] = [];
        }
        groupedByDoc[row.id].push(row);
    });

    // Create Rows grouped by team
    Object.values(groupedByDoc).forEach(members => {
        const first = members[0];

        // If it's a team based game, add a binding header row to visually group them
        if (first.teamSize > 1) {
            const groupTr = document.createElement('tr');
            groupTr.style.backgroundColor = '#f1f5f9'; // Soft distinction color
            
            const groupTd = document.createElement('td');
            groupTd.colSpan = columns.length;
            groupTd.innerHTML = `<strong>🏆 Team:</strong> <span style="color:var(--primary-color)">${first.teamName !== '-' ? first.teamName : 'Unnamed Team'}</span> &nbsp;&nbsp;|&nbsp;&nbsp; <strong>Total Members:</strong> ${first.teamSize}`;
            groupTd.style.textAlign = 'center';
            groupTd.style.fontSize = '0.9rem';
            
            groupTr.appendChild(groupTd);
            tableBody.appendChild(groupTr);
        }

        // Print the members row by row under their team
        members.forEach((row, index) => {
            const tr = document.createElement('tr');
            columns.forEach(col => {
                const td = document.createElement('td');
                
                // Hide repetitive team-level information for teammates to clean up the UI
                if (index > 0 && first.teamSize > 1 && 
                   (col.key === 'event' || col.key === 'teamName' || col.key === 'teamSize')) {
                    td.textContent = ''; // Blank visually
                } else {
                    td.textContent = row[col.key];
                }
                
                tr.appendChild(td);
            });
            tableBody.appendChild(tr);
        });
    });
}

// Apply Filters
function applyFilters() {
    const searchVal = searchFilter.value.toLowerCase();
    const eventVal = eventFilter.value.toLowerCase();
    const deptVal = departmentFilter.value;
    const yearVal = yearFilter.value;
    const genderVal = genderFilter.value;

    filteredData = registrationsData.filter(row => {
        // Search Filter
        let matchesSearch = true;
        if (searchVal) {
            matchesSearch = Object.values(row).some(val => 
                String(val).toLowerCase().includes(searchVal)
            );
        }

        // Dropdown Filters
        const matchesEvent = eventVal === "" || (row.event && row.event.toLowerCase() === eventVal);
        const matchesDept = deptVal === "" || row.department === deptVal;
        const matchesYear = yearVal === "" || row.year === yearVal;
        const matchesGender = genderVal === "" || row.gender === genderVal;

        return matchesSearch && matchesEvent && matchesDept && matchesYear && matchesGender;
    });

    renderTable(filteredData);
}

// Listeners for filter actions
applyFiltersBtn.addEventListener('click', applyFilters);
searchFilter.addEventListener('input', applyFilters);

// Dynamically hide/show Department filter since it's strictly only for Chatbot
eventFilter.addEventListener('change', () => {
    const deptGroup = document.getElementById('deptFilterContainer');
    if (eventFilter.value === 'chatbot') {
        deptGroup.style.display = 'flex';
    } else {
        deptGroup.style.display = 'none';
        departmentFilter.value = ''; // Prevent hidden filtering
    }
    // Automatically apply filters on event change
    applyFilters();
});

resetFiltersBtn.addEventListener('click', () => {
    searchFilter.value = '';
    eventFilter.value = '';
    departmentFilter.value = '';
    yearFilter.value = '';
    genderFilter.value = '';
    
    // Reset UI visibility
    document.getElementById('deptFilterContainer').style.display = 'none';
    
    applyFilters();
});

// Export to Excel using SheetJS
exportExcelBtn.addEventListener('click', () => {
    if (filteredData.length === 0) {
        alert("No data available to export.");
        return;
    }

    const exportData = filteredData.map(row => {
        let neatRow = {};
        columns.forEach(col => {
            neatRow[col.label] = row[col.key];
        });
        return neatRow;
    });

    const worksheet = XLSX.utils.json_to_sheet(exportData);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Registrations");
    
    // Auto-size columns slightly
    const colWidths = columns.map(c => ({ wch: Math.max(c.label.length + 2, 12) }));
    worksheet['!cols'] = colWidths;

    XLSX.writeFile(workbook, "ASCII_Events_Report.xlsx");
});

// Init
document.addEventListener('DOMContentLoaded', fetchRegistrations);
