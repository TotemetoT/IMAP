const RENDER_API_URL = "https://imap-bi2w.onrender.com";

// Dynamically determine the base path for localhost vs. GitHub Pages
const BASE_PATH = window.location.hostname.includes("github.io")
    ? `/${window.location.pathname.split("/")[1]}`
    : "";

function parseLocationParts(rawLocation) {
    if (!rawLocation) return { building: "", room: "" };
    const clean = rawLocation.trim().toUpperCase();
    const match = clean.match(/^([A-Z]+)\s+([A-Z]?\d{3,5}(?:-[A-Z0-9]+|[A-Z])?)$/);
    if (match) {
        return { building: match[1], room: match[2] };
    }
    const rMatch = clean.match(/([A-Z]?\d{3,5}(?:-[A-Z0-9]+|[A-Z])?)/);
    return {
        building: (document.body.dataset.building || "").trim().toUpperCase(),
        room: rMatch ? rMatch[1] : ""
    };
}

// ============================================================
// HELPER FUNCTIONS
// ============================================================

function getTodayCode() {
    const day = new Date().getDay();
    return ["U", "M", "T", "W", "R", "F", "S"][day];
}

function formatTimeRange(timeStr) {
    if (!timeStr) return "N/A";

    const formatHHMM = (hhmm) => {
        const clean = hhmm.trim();
        if (clean.length === 4) {
            return `${clean.slice(0, 2)}:${clean.slice(2)}`;
        }
        return clean;
    };

    if (timeStr.includes("-")) {
        return timeStr
            .split("-")
            .map(t => formatHHMM(t))
            .join(" - ");
    }

    return formatHHMM(timeStr);
}

function setupCoordinateTracker() {
    const mouseX = document.getElementById("mouse-x");
    const mouseY = document.getElementById("mouse-y");

    document.querySelectorAll(".room-overlay").forEach(svg => {
        svg.addEventListener("mousemove", (e) => {
            const rect = svg.getBoundingClientRect();
            const x = Math.round(((e.clientX - rect.left) / rect.width) * 1000);
            const y = Math.round(((e.clientY - rect.top) / rect.height) * 1000);

            if (mouseX) mouseX.textContent = x;
            if (mouseY) mouseY.textContent = y;
        });
    });
}

// RENDER CLICKABLE INSTRUCTOR LINKS

async function openProfessorByName(instructorName) {
    const cleanName = (instructorName || "").trim();
    if (!cleanName || cleanName === "N/A") return;

    const roomName = document.getElementById("room-name");
    const roomDescription = document.getElementById("room-description");

    if (roomName) roomName.textContent = cleanName;
    if (roomDescription) roomDescription.textContent = "Loading professor details and courses...";

    try {
        const url = new URL(`${RENDER_API_URL}/api/search`);
        url.searchParams.append("type", "professor");
        url.searchParams.append("query", cleanName);

        const res = await fetch(url.toString());
        if (!res.ok) throw new Error(`HTTP error! status: ${res.status}`);

        const data = await res.json();
        const matches = data.results || [];

        if (matches.length > 0) {
            await displayProfessorDetails(matches[0]);
            return;
        }
    } catch (err) {
        console.error("Error looking up professor profile:", err);
    }

    // Fallback if the instructor is not listed in the faculty office CSV
    await displayProfessorDetails({
        name: cleanName,
        office: "",
        email: "",
        department: "",
        college: "",
        website: ""
    });
}

function buildInstructorLinks(rawInstructor) {
    const container = document.createElement("span");
    const text = (rawInstructor || "").trim();

    if (!text || text === "N/A") {
        container.textContent = "N/A";
        return container;
    }

    const instructors = text.split(";").map(s => s.trim()).filter(Boolean);
    instructors.forEach((instName, idx) => {
        if (idx > 0) {
            container.appendChild(document.createTextNode("; "));
        }
        const link = document.createElement("a");
        link.href = "#";
        link.textContent = instName;
        link.style.cssText = "color: #0056b3; font-weight: bold; text-decoration: underline; cursor: pointer;";
        link.addEventListener("click", (e) => {
            e.preventDefault();
            e.stopPropagation();
            openProfessorByName(instName);
        });
        container.appendChild(link);
    });

    return container;
}

// ============================================================
// BUILDING & ROOM NAVIGATION HELPERS
// ============================================================

function navigateToBuildingRoom(buildingCode, roomId, skipRoomInfo = false) {
    if (!roomId) return;

    const currentBuilding = (document.body.dataset.building || "").trim().toUpperCase();
    const targetBuilding = (buildingCode || "").trim().toUpperCase();

    const buildingPages = {
        "TFAC": `${BASE_PATH}/website/Buildings/TFAC/index.html`,
        "LUTR": `${BASE_PATH}/website/Buildings/LUTR/index.html`,
        "SERC": `${BASE_PATH}/website/Buildings/SERC/index.html`,
        "FORBES": `${BASE_PATH}/website/Buildings/FORBES/index.html`,
        "MCM": `${BASE_PATH}/website/Buildings/MCM/index.html`,
        "TRIB": `${BASE_PATH}/website/Buildings/TRIB/index.html`,
        "FERG": `${BASE_PATH}/website/Buildings/FERG/index.html`
    };

    if (targetBuilding && targetBuilding !== currentBuilding && buildingPages[targetBuilding]) {
        window.location.href = `${buildingPages[targetBuilding]}?room=${encodeURIComponent(roomId)}`;
        return;
    }

    selectAndHighlightRoom(roomId, skipRoomInfo);
}

function selectAndHighlightRoom(roomId, skipRoomInfo = false) {
    if (!roomId) return;

    const cleanRoomId = roomId.trim().toUpperCase();
    const digitMatch = cleanRoomId.match(/\d/);
    const floorNum = digitMatch ? digitMatch[0] : cleanRoomId.charAt(0);

    if (typeof showFloor === "function") {
        showFloor(floorNum);
    }

    setTimeout(() => {
        const targetRoom = document.querySelector(
            `.room[data-room="${cleanRoomId}"], .room[data-name*="${cleanRoomId}"]`
        );

        if (targetRoom) {
            document.querySelectorAll(".room.selected").forEach(r => r.classList.remove("selected"));
            targetRoom.classList.add("selected");

            if (!skipRoomInfo) {
                updateRoomInformation(targetRoom);
            }

            targetRoom.scrollIntoView({ behavior: "smooth", block: "center" });
        } else {
            console.warn(`Room polygon for ${cleanRoomId} not found on floor ${floorNum}.`);
        }
    }, 150);
}

function checkUrlForTargetRoom() {
    const urlParams = new URLSearchParams(window.location.search);
    const targetRoomId = urlParams.get("room");

    if (targetRoomId) {
        setTimeout(() => {
            selectAndHighlightRoom(targetRoomId);
        }, 400);
    }
}

// ============================================================
// HELPER: RENDER A PROFESSOR COURSE CARD
// ============================================================
function buildProfessorCourseCard(item) {
    const card = document.createElement("div");
    card.className = "prof-course-card";
    card.style.marginTop = "8px";
    card.style.padding = "8px";
    card.style.background = "#f0f4f8";
    card.style.borderRadius = "4px";

    const formattedTime = formatTimeRange(item.time);
    const rawLocation = item.location || "N/A";
    const fullCourseLabel = `${item.course}${item.title ? ` - ${item.title}` : ''}`;

    card.innerHTML = `
        <span><a href="#" class="course-full-link" style="color: #004d99; font-weight: bold; text-decoration: underline; cursor: pointer;">${fullCourseLabel}</a></span><br>
        <small>CRN: ${item.crn || "N/A"}</small><br>
        <small>Days: ${item.days || "N/A"} | Time: ${formattedTime}</small><br>
        <small>Location: <a href="#" class="section-room-link" style="color: #0056b3; font-weight: bold; text-decoration: underline; cursor: pointer;">${rawLocation}</a></small>
    `;

    const courseLink = card.querySelector(".course-full-link");
    if (courseLink) {
        courseLink.addEventListener("click", (e) => {
            e.preventDefault();
            e.stopPropagation();
            displayCourseSections(item.course);
        });
    }

    const roomLink = card.querySelector(".section-room-link");
    if (roomLink && rawLocation !== "N/A") {
        roomLink.addEventListener("click", (e) => {
            e.preventDefault();
            e.stopPropagation();
            const parsed = parseLocationParts(rawLocation);
            if (parsed.room) {
                navigateToBuildingRoom(parsed.building, parsed.room);
            }
        });
    }

    return card;
}

// ============================================================
// COURSE SECTIONS DISPLAY IN INFO BOX
// ============================================================

async function displayCourseSections(courseCode) {
    const roomDescription = document.getElementById("room-description");
    const roomName = document.getElementById("room-name");

    if (!roomDescription || !roomName) return;

    roomName.textContent = `Course: ${courseCode}`;
    roomDescription.textContent = "Fetching course sections...";

    try {
        const url = new URL(`${RENDER_API_URL}/api/search`);
        url.searchParams.append("type", "course");
        url.searchParams.append("query", courseCode);

        const res = await fetch(url.toString());
        if (!res.ok) throw new Error(`HTTP error! status: ${res.status}`);

        const data = await res.json();
        const results = data.results || [];

        if (results.length === 0) {
            roomDescription.textContent = `No active sections found for ${courseCode}.`;
            return;
        }

        roomDescription.replaceChildren();

        const heading = document.createElement("strong");
        heading.textContent = `Offered Sections for ${courseCode}:`;
        heading.style.display = "block";
        heading.style.marginBottom = "8px";
        roomDescription.appendChild(heading);

        results.forEach(item => {
            const entry = document.createElement("div");
            entry.className = "course-section-card";
            entry.style.marginTop = "8px";
            entry.style.padding = "8px";
            entry.style.background = "#f0f4f8";
            entry.style.borderRadius = "4px";

            const formattedTime = formatTimeRange(item.time);
            const rawLocation = item.location || "N/A";
            const fullCourseLabel = item.course ? `${item.course}${item.title ? ` - ${item.title}` : ''}` : courseCode;

            entry.innerHTML = `
                <strong>CRN: ${item.crn || "N/A"}</strong> - <span>${fullCourseLabel}</span><br>
                <small>Days: ${item.days || "N/A"} | Time: ${formattedTime}</small><br>
                <small>Location: <a href="#" class="section-room-link" style="color: #0056b3; font-weight: bold; text-decoration: underline; cursor: pointer;">${rawLocation}</a></small><br>
                <small class="instructor-line">Instructor: </small>
            `;

            const instructorLine = entry.querySelector(".instructor-line");
            if (instructorLine) {
                instructorLine.appendChild(buildInstructorLinks(item.instructor));
            }

            const roomLink = entry.querySelector(".section-room-link");
            if (roomLink && rawLocation !== "N/A") {
                roomLink.addEventListener("click", (e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    const parsed = parseLocationParts(rawLocation);
                    if (parsed.room) {
                        navigateToBuildingRoom(parsed.building, parsed.room);
                    }
                });
            }

            roomDescription.appendChild(entry);
        });

    } catch (err) {
        console.error("Error fetching course sections:", err);
        roomDescription.textContent = `Unable to fetch sections for ${courseCode}.`;
    }
}

// ============================================================
// DISPLAY PROFESSOR DETAILS & COURSES TAUGHT
// ============================================================
async function displayProfessorDetails(prof) {
    const roomName = document.getElementById("room-name");
    const roomDescription = document.getElementById("room-description");

    if (!roomName || !roomDescription || !prof) return;

    roomName.textContent = prof.name;
    roomDescription.textContent = "Loading professor details and courses...";

    const officeLocation = prof.office || "";
    if (officeLocation) {
        const parsed = parseLocationParts(officeLocation);
        if (parsed.room) {
            navigateToBuildingRoom(parsed.building, parsed.room, true);
        }
    }

    try {
        roomDescription.replaceChildren();

        const profHeader = document.createElement("div");
        profHeader.className = "prof-info-header";
        profHeader.style.padding = "10px";
        profHeader.style.marginBottom = "12px";
        profHeader.style.background = "#eef6ff";
        profHeader.style.borderLeft = "4px solid #0056b3";
        profHeader.style.borderRadius = "4px";

        profHeader.innerHTML = `
            <div style="font-size: 0.95em; color: #333; margin-bottom: 3px;">
                <strong>Email:</strong> ${prof.email ? `<a href="mailto:${prof.email}">${prof.email}</a>` : "N/A"}
            </div>
            <div style="font-size: 0.95em; color: #333; margin-bottom: 3px;">
                <strong>Department:</strong> ${prof.department || "N/A"}
            </div>
            <div style="font-size: 0.95em; color: #333; margin-bottom: 3px;">
                <strong>College:</strong> ${prof.college || "N/A"}
            </div>
            <div style="font-size: 0.95em; color: #333; margin-bottom: 3px;">
                <strong>Office:</strong> <a href="#" class="prof-office-link" style="color: #0056b3; text-decoration: underline; cursor: pointer;">${officeLocation || "N/A"}</a>
            </div>
            <div style="font-size: 0.95em; color: #333;">
                <strong>CNU Website:</strong> ${prof.website ? `<a href="${prof.website}" target="_blank" rel="noopener noreferrer">Profile Link</a>` : "N/A"}
            </div>
        `;

        const profOfficeLink = profHeader.querySelector(".prof-office-link");
        if (profOfficeLink && officeLocation) {
            profOfficeLink.addEventListener("click", (e) => {
                e.preventDefault();
                e.stopPropagation();
                const parsed = parseLocationParts(officeLocation);
                if (parsed.room) {
                    navigateToBuildingRoom(parsed.building, parsed.room);
                }
            });
        }

        roomDescription.appendChild(profHeader);

        const url = new URL(`${RENDER_API_URL}/api/search`);
        url.searchParams.append("type", "instructor");
        url.searchParams.append("query", prof.name);

        const res = await fetch(url.toString());
        if (!res.ok) throw new Error(`HTTP error! status: ${res.status}`);

        const data = await res.json();
        const courses = data.results || [];

        const coursesHeading = document.createElement("strong");
        coursesHeading.textContent = `Courses Taught by ${prof.name}:`;
        coursesHeading.style.display = "block";
        coursesHeading.style.marginTop = "10px";
        coursesHeading.style.marginBottom = "6px";
        roomDescription.appendChild(coursesHeading);

        if (courses.length === 0) {
            const noCourses = document.createElement("p");
            noCourses.textContent = "No active course sections found for this instructor.";
            noCourses.style.fontSize = "0.9em";
            noCourses.style.color = "#666";
            roomDescription.appendChild(noCourses);
            return;
        }

        courses.forEach(item => {
            roomDescription.appendChild(buildProfessorCourseCard(item));
        });

    } catch (err) {
        console.error("Error loading professor details:", err);
        roomDescription.textContent = `Unable to load courses for ${prof.name}.`;
    }
}

// ============================================================
// FETCH & DISPLAY ROOM / PROFESSOR INFORMATION
// ============================================================
async function updateRoomInformation(room) {
    const roomName = document.getElementById("room-name");
    const roomDescription = document.getElementById("room-description");

    if (!roomName || !roomDescription || !room) return;

    let fullRoomId = room.dataset.name || room.id || room.dataset.room || "Selected Room";
    const building = (document.body.dataset.building || "").trim().toUpperCase();
    const today = getTodayCode();

    if (building && !fullRoomId.toUpperCase().startsWith(building)) {
        fullRoomId = `${building} ${fullRoomId}`;
    }

    roomName.textContent = fullRoomId;
    roomDescription.textContent = "Loading schedule and office information...";

    try {
        const response = await fetch(
            `${RENDER_API_URL}/api/room-times?fullRoomId=${encodeURIComponent(fullRoomId)}&building=${encodeURIComponent(building)}&day=${today}`
        );

        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }

        const data = await response.json();
        const classes = data.classes || [];
        const professors = data.professors || [];

        if (classes.length === 0 && professors.length === 0) {
            roomDescription.textContent = "No classes scheduled or faculty offices assigned to this room.";
            return;
        }

        roomDescription.replaceChildren();

        // -------------------------------------------------------------
        // 1. RENDER FACULTY OCCUPANTS & THEIR SEMESTER COURSES
        // -------------------------------------------------------------
        if (professors.length > 0) {
            const profHeading = document.createElement("strong");
            profHeading.textContent = "Faculty Office Occupant(s):";
            roomDescription.appendChild(profHeading);

            for (const prof of professors) {
                const entry = document.createElement("div");
                entry.className = "room-prof";
                entry.style.margin = "8px 0";
                entry.style.padding = "10px";
                entry.style.background = "#eef6ff";
                entry.style.borderLeft = "4px solid #0056b3";
                entry.style.borderRadius = "4px";

                const officeLocation = prof.office || fullRoomId;

                const nameHeader = document.createElement("div");
                nameHeader.style.cssText = "font-size: 1.05em; font-weight: bold; margin-bottom: 4px;";

                const profLink = document.createElement("a");
                profLink.href = "#";
                profLink.textContent = prof.name;
                profLink.style.cssText = "color: #004d99; text-decoration: underline; cursor: pointer;";

                profLink.addEventListener("click", (e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    displayProfessorDetails(prof);
                });

                nameHeader.appendChild(profLink);
                entry.appendChild(nameHeader);

                const detailsDiv = document.createElement("div");
                detailsDiv.style.cssText = "font-size: 0.9em; color: #333;";
                detailsDiv.innerHTML = `
                    <div style="margin-bottom: 2px;"><strong>Email:</strong> ${prof.email ? `<a href="mailto:${prof.email}">${prof.email}</a>` : "N/A"}</div>
                    <div style="margin-bottom: 2px;"><strong>Department:</strong> ${prof.department || "N/A"}</div>
                    <div style="margin-bottom: 2px;"><strong>College:</strong> ${prof.college || "N/A"}</div>
                    <div style="margin-bottom: 2px;"><strong>Office:</strong> <a href="#" class="office-link-target" style="color: #0056b3; text-decoration: underline; cursor: pointer;">${officeLocation}</a></div>
                    <div><strong>CNU Website:</strong> ${prof.website ? `<a href="${prof.website}" target="_blank" rel="noopener noreferrer">Profile Link</a>` : "N/A"}</div>
                `;

                const officeBtn = detailsDiv.querySelector(".office-link-target");
                if (officeBtn) {
                    officeBtn.addEventListener("click", (e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        const parsed = parseLocationParts(officeLocation);
                        if (parsed.room) {
                            navigateToBuildingRoom(parsed.building, parsed.room);
                        }
                    });
                }

                entry.appendChild(detailsDiv);
                roomDescription.appendChild(entry);

                // Display cards of the courses this professor is teaching during the semester
                let profCourses = Array.isArray(prof.courses) ? prof.courses : null;
                if (profCourses === null) {
                    try {
                        const searchUrl = new URL(`${RENDER_API_URL}/api/search`);
                        searchUrl.searchParams.append("type", "instructor");
                        searchUrl.searchParams.append("query", prof.name);
                        const courseRes = await fetch(searchUrl.toString());
                        if (courseRes.ok) {
                            const courseData = await courseRes.json();
                            profCourses = courseData.results || [];
                        } else {
                            profCourses = [];
                        }
                    } catch {
                        profCourses = [];
                    }
                }

                const coursesHeading = document.createElement("strong");
                coursesHeading.textContent = `Courses Taught by ${prof.name}:`;
                coursesHeading.style.marginTop = "12px";
                coursesHeading.style.display = "block";
                roomDescription.appendChild(coursesHeading);

                if (profCourses.length === 0) {
                    const noCourses = document.createElement("p");
                    noCourses.textContent = "No active course sections found for this instructor.";
                    noCourses.style.fontSize = "0.9em";
                    noCourses.style.color = "#666";
                    roomDescription.appendChild(noCourses);
                } else {
                    profCourses.forEach(item => {
                        roomDescription.appendChild(buildProfessorCourseCard(item));
                    });
                }
            }
        }

        // -------------------------------------------------------------
        // 2. RENDER TODAY'S CLASSES (COMBINED COURSE CODE + TITLE LINK)
        // -------------------------------------------------------------
        if (classes.length > 0) {
            const heading = document.createElement("strong");
            heading.textContent = "Today's Classes:";
            heading.style.marginTop = "14px";
            heading.style.display = "block";
            roomDescription.appendChild(heading);

            classes.forEach(item => {
                const entry = document.createElement("div");
                entry.className = "room-class";
                entry.style.marginTop = "8px";
                entry.style.padding = "8px";
                entry.style.background = "#f0f4f8";
                entry.style.borderRadius = "4px";

                const formattedTime = formatTimeRange(item.time);
                const fullCourseLabel = `${item.course}${item.title ? ` - ${item.title}` : ''}`;

                entry.innerHTML = `
                    <strong>${formattedTime}</strong><br>
                    <span><a href="#" class="course-full-link" style="color: #004d99; font-weight: bold; text-decoration: underline; cursor: pointer;">${fullCourseLabel}</a></span><br>
                    <small class="instructor-line">Instructor: </small>
                `;

                const instructorLine = entry.querySelector(".instructor-line");
                if (instructorLine) {
                    instructorLine.appendChild(buildInstructorLinks(item.instructor));
                }

                const courseLink = entry.querySelector(".course-full-link");
                if (courseLink) {
                    courseLink.addEventListener("click", (e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        displayCourseSections(item.course);
                    });
                }

                roomDescription.appendChild(entry);
            });
        }

    } catch (error) {
        console.error("Error fetching room details from API:", error);
        roomDescription.textContent = "Unable to fetch class schedule or office information.";
    }
}

// ============================================================
// ROOM SELECTION & CLICK HANDLERS
// ============================================================
function initializeRooms() {
    const rooms = document.querySelectorAll(".room");

    rooms.forEach(room => {
        room.addEventListener("click", function (e) {
            e.stopPropagation();

            document.querySelectorAll(".room.selected").forEach(r => r.classList.remove("selected"));
            this.classList.add("selected");
            updateRoomInformation(this);
        });
    });

    console.log(`Initialized click handlers for ${rooms.length} rooms.`);
}

// ============================================================
// FLOOR SWITCHING FUNCTIONALITY
// ============================================================
// ============================================================
// FLOOR SWITCHING FUNCTIONALITY
// ============================================================
function showFloor(floorNumber) {
    document.querySelectorAll(".floor").forEach(floor => {
        floor.classList.remove("active");
    });

    const selectedFloor = document.getElementById(`floor-${floorNumber}`);
    if (selectedFloor) {
        selectedFloor.classList.add("active");
    }

    // Update active state on floor buttons
    const floorButtons = document.querySelectorAll(".floor_button");
    floorButtons.forEach((btn, index) => {
        const onclickAttr = btn.getAttribute("onclick") || "";
        const match = onclickAttr.match(/showFloor\(\s*['"]?(\d+)['"]?\s*\)/);
        const btnFloor = match ? match[1] : String(index + 1);

        btn.classList.toggle("active", btnFloor === String(floorNumber));
    });
}

window.showFloor = showFloor;

// ============================================================
// SEARCH PANEL VIEW CONTROLLER
// ============================================================
function setupSearchHandlers() {
    const navSearchBtn = document.getElementById("nav-search-btn");
    const backToRoomBtn = document.getElementById("back-to-room");
    const clearSearchBtn = document.getElementById("clear-search");
    const roomInfoView = document.getElementById("room-info-view");
    const searchInfoView = document.getElementById("search-info-view");
    const filterTypeSelect = document.getElementById("filter-type");
    const queryField = document.getElementById("query-field");
    const queryLabel = document.getElementById("query-label");
    const filterQueryInput = document.getElementById("filter-query");
    const timeOptions = document.getElementById("time-options");
    const searchForm = document.getElementById("course-search-form");
    const searchResults = document.getElementById("search-results");

    if (!searchForm) return;

    if (navSearchBtn) {
        navSearchBtn.addEventListener("click", (e) => {
            e.preventDefault();
            if (roomInfoView) roomInfoView.hidden = true;
            if (searchInfoView) searchInfoView.hidden = false;
        });
    }

    if (backToRoomBtn) {
        backToRoomBtn.addEventListener("click", () => {
            if (searchInfoView) searchInfoView.hidden = true;
            if (roomInfoView) roomInfoView.hidden = false;
        });
    }

    if (filterTypeSelect) {
        filterTypeSelect.addEventListener("change", () => {
            const val = filterTypeSelect.value;

            if (filterQueryInput) {
                filterQueryInput.value = "";
            }

            if (val === "time") {
                queryField.hidden = true;
                timeOptions.hidden = false;
                if (filterQueryInput) filterQueryInput.removeAttribute("list");
            } else {
                queryField.hidden = false;
                timeOptions.hidden = true;

                const labels = {
                    course: "Course code:",
                    crn: "CRN:",
                    instructor: "Instructor name:",
                    department: "Department name:",
                    college: "College name:",
                    location: "Building / location:"
                };

                const placeholders = {
                    course: "e.g., CPSC 150",
                    crn: "e.g., 8347",
                    instructor: "e.g., Abhishek Phadke",
                    department: "Select or type a department...",
                    college: "Select or type a college...",
                    location: "e.g., LUTR 121 or FORBES 3001"
                };

                queryLabel.textContent = labels[val] || "Search query:";

                if (filterQueryInput) {
                    filterQueryInput.placeholder = placeholders[val] || "";

                    if (val === "department") {
                        filterQueryInput.setAttribute("list", "department-options");
                    } else if (val === "college") {
                        filterQueryInput.setAttribute("list", "college-options");
                    } else {
                        filterQueryInput.removeAttribute("list");
                    }
                }
            }
        });
    }

    if (clearSearchBtn) {
        clearSearchBtn.addEventListener("click", () => {
            searchForm.reset();
            searchResults.replaceChildren();
            if (filterTypeSelect) filterTypeSelect.dispatchEvent(new Event("change"));
        });
    }

    searchForm.addEventListener("submit", async (e) => {
        e.preventDefault();

        const filterType = filterTypeSelect.value;
        const queryVal = filterQueryInput.value.trim();
        const dayVal = document.getElementById("filter-day").value;
        const timeVal = document.getElementById("filter-time").value.trim();

        // Require building name when a bare room number is entered in Building / location
        if (filterType === "location" && /^[A-Za-z]?\d{3,5}(?:-[A-Za-z0-9]+|[A-Za-z])?$/.test(queryVal)) {
            searchResults.textContent = "Missing building name — please use the format LUTR 121 or FORBES 3001.";
            return;
        }

        searchResults.textContent = "Searching...";

        try {
            let results = [];

            if (filterType === "location") {
                const normalizedQuery = queryVal.replace(/\s+/g, " ").toUpperCase();
                const isValidBuildingRoom = /^[A-Z]{3,6}\s+[A-Z]?\d{3,5}(?:-[A-Z0-9]+|[A-Z])?$/.test(normalizedQuery);

                if (!isValidBuildingRoom) {
                    searchResults.textContent = "No results found matching your criteria.";
                    return;
                }

                const locationUrl = new URL(`${RENDER_API_URL}/api/search`);
                locationUrl.searchParams.append("type", "location");
                locationUrl.searchParams.append("query", normalizedQuery);

                const res = await fetch(locationUrl.toString());
                if (!res.ok) throw new Error(`HTTP error! status: ${res.status}`);

                const data = await res.json();
                if (data.error) {
                    searchResults.textContent = data.error;
                    return;
                }
                results = data.results || [];
            } else {
                const url = new URL(`${RENDER_API_URL}/api/search`);
                url.searchParams.append("type", filterType);
                url.searchParams.append("query", queryVal);
                url.searchParams.append("day", dayVal);
                url.searchParams.append("time", timeVal);

                const res = await fetch(url.toString());
                if (!res.ok) throw new Error(`HTTP error! status: ${res.status}`);

                const data = await res.json();

                if (data.error) {
                    searchResults.textContent = data.error;
                    return;
                }

                results = data.results || [];
            }

            if (!results || results.length === 0) {
                searchResults.textContent = "No results found matching your criteria.";
                return;
            }

            searchResults.replaceChildren();

            const countHeading = document.createElement("strong");
            countHeading.textContent = `Found ${results.length} result(s):`;
            searchResults.appendChild(countHeading);

            results.forEach(item => {
                const card = document.createElement("div");
                card.className = "search-result-card";
                card.style.marginTop = "10px";
                card.style.padding = "10px";
                card.style.cursor = "pointer";
                card.style.background = item.result_type === "professor" ? "#eef6ff" : "#f0f4f8";
                if (item.result_type === "professor") card.style.borderLeft = "4px solid #0056b3";
                card.style.borderRadius = "4px";

                if (item.result_type === "professor") {
                    card.innerHTML = `
                        <div style="font-weight: bold; font-size: 1.05em; margin-bottom: 4px;">${item.name}</div>
                        <div><strong>Office:</strong> ${item.office || "N/A"}</div>
                        <div><strong>Email:</strong> ${item.email ? `<a href="mailto:${item.email}">${item.email}</a>` : "N/A"}</div>
                        <div><strong>Department:</strong> ${item.department || "N/A"}</div>
                        <div><strong>College:</strong> ${item.college || "N/A"}</div>
                    `;
                } else {
                    const formattedTime = formatTimeRange(item.time);
                    card.innerHTML = `
                        <strong>${item.course} - ${item.title}</strong><br>
                        <span>CRN: ${item.crn} | Room: ${item.location}</span><br>
                        <span>Time: ${formattedTime}</span><br>
                        <small>Instructor: ${item.instructor || "N/A"}</small>
                    `;
                }

                card.addEventListener("click", () => {
                    const rawRoomStr = item.result_type === "professor" ? item.office : item.location;
                    if (!rawRoomStr) return;

                    const parsed = parseLocationParts(rawRoomStr);
                    if (!parsed.room) return;

                    navigateToBuildingRoom(parsed.building, parsed.room);
                });

                searchResults.appendChild(card);
            });

        } catch (err) {
            console.error("Search error:", err);
            searchResults.textContent = "Error conducting search.";
        }
    });
}

// ======================================
//        Partial Views Injection
// ======================================
document.addEventListener("DOMContentLoaded", async function () {
    try {
        const navRes = await fetch(`${BASE_PATH}/website/navbar.html`);
        if (navRes.ok) {
            const navData = await navRes.text();
            const navContainer = document.getElementById('navbar-placeholder');
            if (navContainer) {
                navContainer.innerHTML = navData;

                if (BASE_PATH) {
                    navContainer.querySelectorAll('a[href^="/"]').forEach(link => {
                        link.setAttribute('href', `${BASE_PATH}${link.getAttribute('href')}`);
                    });
                    navContainer.querySelectorAll('img[src^="/"]').forEach(img => {
                        img.setAttribute('src', `${BASE_PATH}${img.getAttribute('src')}`);
                    });
                }
            }
        }

        const searchRes = await fetch(`${BASE_PATH}/website/searchbar.html`);
        if (searchRes.ok) {
            const searchData = await searchRes.text();
            const searchContainer = document.getElementById('searchbar-placeholder');
            if (searchContainer) searchContainer.innerHTML = searchData;
        }

        setupSearchHandlers();

    } catch (err) {
        console.error("Error loading component partials:", err);
    }
});

// ======================================
//         VIDEO PLAYBACK SPEED
// ======================================

document.addEventListener("DOMContentLoaded", () => {
    const heroVideo = document.getElementById("hero-video");
    
    if (heroVideo) {
        heroVideo.playbackRate = 0.5; 
    }
});

// ======================================
//          DOM Initialization
// ======================================
document.addEventListener("DOMContentLoaded", () => {
    initializeRooms();
    setupCoordinateTracker();

    // Highlight the button matching the initially active floor (e.g., Floor 1)
    const initialActiveFloor = document.querySelector(".floor.active");
    if (initialActiveFloor && initialActiveFloor.id.startsWith("floor-")) {
        const initialFloorNum = initialActiveFloor.id.replace("floor-", "");
        showFloor(initialFloorNum);
    }

    checkUrlForTargetRoom();
});