// API Configuration - Update these endpoints with your actual API URLs
const API_BASE_URL = 'http://localhost:5000/api';
const API_ENDPOINTS = {
    user: '/users/profile',
    stations: '/stations',
    // backend exposes GET /api/slots/station/:station_id
    slotsByStation: '/slots/station',
    bookings: '/bookings/user'
};

// DOM elements
const tabButtons = document.querySelectorAll('.nav-link');
const tabContents = document.querySelectorAll('.tab-content');
const userNameEl = document.getElementById('userName');
const userRoleEl = document.getElementById('userRole');
const profileForm = document.getElementById('profileForm');
const stationsList = document.querySelector('#stationsList tbody');
const bookingForm = document.getElementById('bookingForm');
const bStationSelect = document.getElementById('b_station_id');
const bSlotSelect = document.getElementById('b_slot_id');
const slotsStationSelect = document.getElementById('slots_station_id');
const slotsList = document.querySelector('#slotsList tbody');
const historyList = document.querySelector('#historyList tbody');
const searchBtn = document.getElementById('searchBtn');
const loadSlotsBtn = document.getElementById('loadSlots');
const filterHistoryBtn = document.getElementById('filterHistory');
const logoutBtn = document.getElementById('logoutBtn');
const notificationEl = document.getElementById('notification');

// Current user data
let currentUser = null;
let authToken = null;

// Initialize the dashboard
function initDashboard() {
    // Check if user is logged in (in a real app, you would verify the token)
    authToken = localStorage.getItem('user_token');
    
    if (!authToken) {
        // Redirect to login if not authenticated
        window.location.href = '../auth/login.html';
        return;
    }
    
    // Fetch user data and initialize the dashboard
    fetchUserData();
    
    // Load stations for booking dropdowns
    loadStationsForBooking();
    
    // Set default date and time values
    const today = new Date();
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);
    
    const dateInput = document.getElementById('b_date');
    if (dateInput) {
        dateInput.value = tomorrow.toISOString().split('T')[0];
    }
    
    const startTimeInput = document.getElementById('b_start_time');
    if (startTimeInput) {
        startTimeInput.value = '09:00';
    }
    
    const endTimeInput = document.getElementById('b_end_time');
    if (endTimeInput) {
        endTimeInput.value = '10:00';
    }
    
    // Set up event listeners
    setupEventListeners();
}

// Set up event listeners
function setupEventListeners() {
    // Tab navigation
    tabButtons.forEach(button => {
        button.addEventListener('click', () => {
            const tabId = button.getAttribute('data-tab');
            console.log('User dashboard switching to tab:', tabId);
            
            // Update active tab button
            tabButtons.forEach(btn => btn.classList.remove('active'));
            button.classList.add('active');
            
            // Show active tab content
            tabContents.forEach(content => {
                content.classList.remove('active');
                if (content.id === tabId + 'Section') {
                    content.classList.add('active');
                    console.log('Showing user section:', content.id);
                }
            });
            
            // Load data for the selected tab if needed
            if (tabId === 'stations') loadStations();
            if (tabId === 'history') loadBookingHistory();
        });
    });
    
    // Profile form submission
    profileForm.addEventListener('submit', function(e) {
        e.preventDefault();
        updateUserProfile();
    });
    
    // Booking form submission
    bookingForm.addEventListener('submit', function(e) {
        e.preventDefault();
        createBooking();
    });
    
    // Station selection for booking
    bStationSelect.addEventListener('change', function() {
        const stationId = this.value;
        bSlotSelect.disabled = !stationId;
        
        if (stationId) {
            fetchSlotsForStation(stationId, 'booking');
        } else {
            bSlotSelect.innerHTML = '<option value="">Select Slot</option>';
        }
    });
    
    // Search stations
    searchBtn.addEventListener('click', loadStations);
    
    // Load slots for a station
    loadSlotsBtn.addEventListener('click', function() {
        const stationId = slotsStationSelect.value;
        const date = document.getElementById('slots_date').value;
        
        if (!stationId || !date) {
            showNotification('Please select a station and date', 'error');
            return;
        }
        
        fetchSlotsForStation(stationId, 'view', date);
    });
    
    // Handle station selection for booking
    const bookingStationSelect = document.getElementById('b_station_id');
    if (bookingStationSelect) {
        bookingStationSelect.addEventListener('change', function() {
            const stationId = this.value;
            const slotSelect = document.getElementById('b_slot_id');
            
            if (stationId) {
                // Enable slot dropdown
                slotSelect.disabled = false;
                slotSelect.innerHTML = '<option value="">Loading slots...</option>';
                
                // Load slots for this station
                loadSlotsForBooking(stationId);
            } else {
                // Disable slot dropdown
                slotSelect.disabled = true;
                slotSelect.innerHTML = '<option value="">Choose a slot...</option>';
            }
        });
    }
    
    // Filter history
    filterHistoryBtn.addEventListener('click', loadBookingHistory);
    
    // Logout button
    logoutBtn.addEventListener('click', function(e) {
        e.preventDefault();
        logoutUser();
    });
}

// API Functions
async function apiRequest(endpoint, options = {}) {
    try {
        const response = await fetch(`${API_BASE_URL}${endpoint}`, {
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${authToken}`,
                ...options.headers
            },
            ...options
        });
        
        if (response.status === 401) {
            // Token expired or invalid
            logoutUser();
            throw new Error('Authentication failed');
        }
        
        const data = await response.json();
        
        if (!response.ok) {
            throw new Error(data.message || 'Request failed');
        }
        
        return data;
    } catch (error) {
        console.error('API request error:', error);
        showNotification(error.message || 'An error occurred', 'error');
        throw error;
    }
}

// Fetch user data
async function fetchUserData() {
    try {
        let userData = await apiRequest(API_ENDPOINTS.user);
        // normalize { user: {...} } shape
        if (userData && userData.user) userData = userData.user;
        currentUser = userData || {};
        
        // Update UI with user data
        userNameEl.textContent = userData.name || 'User';
        userRoleEl.textContent = userData.role || 'user';
        
        // Prefill profile form
        document.getElementById('name').value = userData.name || '';
        document.getElementById('email').value = userData.email || '';
        document.getElementById('phone_number').value = userData.phone_number || '';
        document.getElementById('vehicle_type').value = userData.vehicle_type || '';
        document.getElementById('vehicle_number').value = userData.vehicle_number || '';
        
        // Load initial data
        loadStations();
        loadBookingHistory();
        populateStationDropdowns();
        
    } catch (error) {
        console.error('Failed to fetch user data:', error);
    }
}

// Update user profile
async function updateUserProfile() {
    try {
        const formData = {
            name: document.getElementById('name').value,
            phone_number: document.getElementById('phone_number').value,
            vehicle_type: document.getElementById('vehicle_type').value,
            vehicle_number: document.getElementById('vehicle_number').value
        };

        // No PUT endpoint defined in backend; skip call and just notify user.
        console.warn('No update profile endpoint available. Skipping network call.');
        showNotification('Profile saved locally (no backend endpoint provided)', 'info');
    } catch (error) {
        console.error('Failed to update profile:', error);
    }
}

// Load and display stations
async function loadStations() {
    try {
        const searchQuery = document.getElementById('search_q').value;
        const filterType = document.getElementById('filter_type').value;
        const filterStatus = document.getElementById('filter_status').value;
        
        // Build query string
        const params = new URLSearchParams();
        if (searchQuery) params.append('q', searchQuery);
        if (filterType) params.append('type', filterType);
        if (filterStatus) params.append('status', filterStatus);
        
        let stations = await apiRequest(`${API_ENDPOINTS.stations}`);
        // normalize {stations: [...]} shape
        stations = stations.stations || stations || [];
        
        // Clear existing table
        stationsList.innerHTML = '';
        
        if (stations.length === 0) {
            stationsList.innerHTML = '<tr><td colspan="7" style="text-align: center;">No stations found</td></tr>';
            return;
        }
        
        // Add stations to table
        stations.forEach(station => {
            const row = document.createElement('tr');
            
            row.innerHTML = `
                <td><strong>${station.station_name}</strong></td>
                <td>${station.location}</td>
                <td><span class="badge badge-${station.charging_type === 'fast' ? 'success' : 'info'}">${station.charging_type}</span></td>
                <td>${station.total_slots}</td>
                <td><strong>${station.available_slots}</strong></td>
                <td><span class="badge badge-${station.station_status === 'active' ? 'success' : 'danger'}">${station.station_status}</span></td>
                <td>
                    <button class="btn btn-outline btn-sm" data-station-id="${station.station_id}">
                        <span>👁️</span>
                        View Slots
                    </button>
                </td>
            `;
            
            stationsList.appendChild(row);
        });
        
        // Add event listeners to view slots buttons
        document.querySelectorAll('[data-station-id]').forEach(button => {
            button.addEventListener('click', function() {
                const stationId = this.getAttribute('data-station-id');
                // Switch to bookings tab and pre-select this station
                tabButtons.forEach(btn => btn.classList.remove('active'));
                document.querySelector('[data-tab="bookings"]').classList.add('active');
                
                tabContents.forEach(content => {
                    content.classList.remove('active');
                    if (content.id === 'bookingsSection') {
                        content.classList.add('active');
                    }
                });
                
                slotsStationSelect.value = stationId;
                document.getElementById('slots_date').valueAsDate = new Date();
                fetchSlotsForStation(stationId, 'view', new Date().toISOString().split('T')[0]);
            });
        });
        
    } catch (error) {
        console.error('Failed to load stations:', error);
        stationsList.innerHTML = '<tr><td colspan="7" style="text-align: center;">Failed to load stations</td></tr>';
    }
}

// Load stations for booking dropdowns
async function loadStationsForBooking() {
    try {
        const stations = await apiRequest(`${API_ENDPOINTS.stations}`);
        const stationsList = stations.stations || stations || [];
        
        // Populate booking station dropdown
        const bookingStationSelect = document.getElementById('b_station_id');
        if (bookingStationSelect) {
            bookingStationSelect.innerHTML = '<option value="">Choose a station...</option>';
            stationsList.forEach(station => {
                if (station.station_status === 'active') {
                    const option = document.createElement('option');
                    option.value = station.station_id;
                    option.textContent = `${station.station_name} - ${station.location}`;
                    bookingStationSelect.appendChild(option);
                }
            });
        }
        
        // Populate slots station dropdown
        const slotsStationSelect = document.getElementById('slots_station_id');
        if (slotsStationSelect) {
            slotsStationSelect.innerHTML = '<option value="">Choose a station...</option>';
            stationsList.forEach(station => {
                if (station.station_status === 'active') {
                    const option = document.createElement('option');
                    option.value = station.station_id;
                    option.textContent = `${station.station_name} - ${station.location}`;
                    slotsStationSelect.appendChild(option);
                }
            });
        }
        
    } catch (error) {
        console.error('Failed to load stations for booking:', error);
    }
}

// Load slots for booking
async function loadSlotsForBooking(stationId) {
    try {
        const slots = await apiRequest(`${API_ENDPOINTS.slotsByStation}/${stationId}`);
        const slotsList = slots.slots || slots || [];
        
        const slotSelect = document.getElementById('b_slot_id');
        if (slotSelect) {
            slotSelect.innerHTML = '<option value="">Choose a slot...</option>';
            slotsList.forEach(slot => {
                if (slot.slot_status === 'available') {
                    const option = document.createElement('option');
                    option.value = slot.slot_id;
                    option.textContent = `Slot ${slot.slot_number} - Available`;
                    slotSelect.appendChild(option);
                }
            });
        }
        
    } catch (error) {
        console.error('Failed to load slots for booking:', error);
        const slotSelect = document.getElementById('b_slot_id');
        if (slotSelect) {
            slotSelect.innerHTML = '<option value="">Failed to load slots</option>';
        }
    }
}

// Populate station dropdowns
async function populateStationDropdowns() {
    try {
        let stations = await apiRequest(API_ENDPOINTS.stations);
        stations = stations.stations || stations || [];
        
        // Clear existing options
        bStationSelect.innerHTML = '<option value="">Select Station</option>';
        slotsStationSelect.innerHTML = '<option value="">Select Station</option>';
        
        // Add stations to dropdowns
        stations.forEach(station => {
            if (station.station_status === 'active') {
                const option1 = document.createElement('option');
                option1.value = station.station_id;
                option1.textContent = `${station.station_name} (${station.location})`;
                bStationSelect.appendChild(option1);
                
                const option2 = document.createElement('option');
                option2.value = station.station_id;
                option2.textContent = `${station.station_name} (${station.location})`;
                slotsStationSelect.appendChild(option2);
            }
        });
    } catch (error) {
        console.error('Failed to load stations for dropdown:', error);
    }
}

// Fetch slots for a station
async function fetchSlotsForStation(stationId, purpose, date = null) {
    try {
        const endpoint = `${API_ENDPOINTS.slotsByStation}/${stationId}`;
        let slots = await apiRequest(endpoint);
        slots = slots.slots || slots || [];
        
        if (purpose === 'booking') {
            // Populate booking dropdown
            bSlotSelect.innerHTML = '<option value="">Select Slot</option>';
            
            slots.forEach(slot => {
                if (slot.slot_status === 'available') {
                    const option = document.createElement('option');
                    option.value = slot.slot_id;
                    option.textContent = `Slot ${slot.slot_number}`;
                    bSlotSelect.appendChild(option);
                }
            });
            
            if (bSlotSelect.options.length === 1) {
                const option = document.createElement('option');
                option.value = '';
                option.textContent = 'No available slots';
                option.disabled = true;
                bSlotSelect.appendChild(option);
            }
        } else {
            // Display slots in table
            slotsList.innerHTML = '';
            
            if (slots.length === 0) {
                slotsList.innerHTML = '<tr><td colspan="4" style="text-align: center;">No slots found</td></tr>';
                return;
            }
            
            slots.forEach(slot => {
                const row = document.createElement('tr');
                
                row.innerHTML = `
                    <td><strong>Slot ${slot.slot_number}</strong></td>
                    <td><span class="badge badge-${slot.slot_status === 'available' ? 'success' : slot.slot_status === 'booked' ? 'danger' : 'warning'}">${slot.slot_status}</span></td>
                    <td>${slot.available_from || 'N/A'}</td>
                    <td>${slot.available_until || 'N/A'}</td>
                `;
                
                slotsList.appendChild(row);
            });
        }
    } catch (error) {
        console.error('Failed to fetch slots:', error);
        
        if (purpose === 'view') {
            slotsList.innerHTML = '<tr><td colspan="4" style="text-align: center;">Failed to load slots</td></tr>';
        }
    }
}

// Create a new booking
async function createBooking() {
    try {
        const stationId = bStationSelect.value;
        const slotId = bSlotSelect.value;
        const date = document.getElementById('b_date').value;
        const startTime = document.getElementById('b_start_time').value;
        const endTime = document.getElementById('b_end_time').value;
        
        // Validate all fields
        if (!stationId || !slotId || !date || !startTime || !endTime) {
            showNotification('Please fill in all required fields', 'error');
            return;
        }
        
        // Validate date is not in the past
        const selectedDate = new Date(date);
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        
        if (selectedDate < today) {
            showNotification('Please select a future date', 'error');
            return;
        }
        
        // Validate time range
        if (startTime >= endTime) {
            showNotification('End time must be after start time', 'error');
            return;
        }
        
        const bookingData = {
            station_id: parseInt(stationId),
            slot_id: parseInt(slotId),
            booking_date: date,
            start_time: startTime.length === 5 ? `${startTime}:00` : startTime,
            end_time: endTime.length === 5 ? `${endTime}:00` : endTime
        };
        
        console.log('Creating booking with data:', bookingData);
        
        const newBooking = await apiRequest(API_ENDPOINTS.bookings, {
            method: 'POST',
            body: JSON.stringify(bookingData)
        });
        
        showNotification('Booking successful! Your booking is now pending approval.', 'success');
        
        // Reset form
        bookingForm.reset();
        bSlotSelect.disabled = true;
        bSlotSelect.innerHTML = '<option value="">Choose a slot...</option>';
        
        // Set default values again
        const tomorrow = new Date();
        tomorrow.setDate(tomorrow.getDate() + 1);
        document.getElementById('b_date').value = tomorrow.toISOString().split('T')[0];
        document.getElementById('b_start_time').value = '09:00';
        document.getElementById('b_end_time').value = '10:00';
        
        // Reload booking history
        loadBookingHistory();
        
    } catch (error) {
        console.error('Failed to create booking:', error);
        showNotification(`Failed to create booking: ${error.message}`, 'error');
    }
}

// Load and display booking history
async function loadBookingHistory() {
    try {
        const filter = document.getElementById('history_filter').value;
        
        let endpoint = API_ENDPOINTS.bookings;
        if (filter !== 'all') {
            endpoint += `?status=${filter}`;
        }
        
        const data = await apiRequest(endpoint);
        const bookings = data.bookings || data || [];
        
        // Clear existing table
        historyList.innerHTML = '';
        
        if (bookings.length === 0) {
            historyList.innerHTML = '<tr><td colspan="8" style="text-align: center;">No bookings found</td></tr>';
            return;
        }
        
        // Add bookings to table
        bookings.forEach(booking => {
            const row = document.createElement('tr');
            
            // Format date for display
            const bookingDate = new Date(booking.booking_date).toLocaleDateString();
            
            // Get status badge class
            const getStatusBadgeClass = (status) => {
                switch(status) {
                    case 'pending': return 'badge-warning';
                    case 'approved': return 'badge-success';
                    case 'rejected': return 'badge-danger';
                    case 'cancelled': return 'badge-secondary';
                    default: return 'badge-secondary';
                }
            };
            
            const getPaymentBadgeClass = (status) => {
                switch(status) {
                    case 'paid': return 'badge-success';
                    case 'pending': return 'badge-warning';
                    case 'unpaid': return 'badge-danger';
                    default: return 'badge-secondary';
                }
            };
            
            row.innerHTML = `
                <td><strong>#${booking.booking_id}</strong></td>
                <td>${booking.station_name}</td>
                <td><strong>Slot ${booking.slot_number}</strong></td>
                <td>${bookingDate}</td>
                <td>${booking.start_time} - ${booking.end_time}</td>
                <td><span class="badge ${getStatusBadgeClass(booking.booking_status)}">${booking.booking_status}</span></td>
                <td><span class="badge ${getPaymentBadgeClass(booking.payment_status)}">${booking.payment_status}</span></td>
                <td>
                    <div style="display: flex; gap: 0.5rem;">
                        ${booking.booking_status === 'pending' ? `
                            <button class="btn btn-danger btn-sm" data-booking-id="${booking.booking_id}" data-action="cancel">
                                <span>❌</span>
                                Cancel
                            </button>
                        ` : ''}
                        <button class="btn btn-outline btn-sm" data-booking-id="${booking.booking_id}" data-action="delete">
                            <span>🗑️</span>
                            Delete
                        </button>
                    </div>
                </td>
            `;
            
            historyList.appendChild(row);
        });
        
        // Add event listeners to action buttons
        document.querySelectorAll('[data-booking-id]').forEach(button => {
            button.addEventListener('click', function() {
                const bookingId = this.getAttribute('data-booking-id');
                const action = this.getAttribute('data-action');
                
                if (action === 'cancel') {
                    cancelBooking(bookingId);
                } else if (action === 'delete') {
                    deleteBooking(bookingId);
                }
            });
        });
        
    } catch (error) {
        console.error('Failed to load booking history:', error);
        historyList.innerHTML = '<tr><td colspan="8" style="text-align: center;">Failed to load bookings</td></tr>';
    }
}

// Cancel a booking
async function cancelBooking(bookingId) {
    try {
        if (!confirm('Are you sure you want to cancel this booking?')) {
            return;
        }
        
        await apiRequest(`${API_ENDPOINTS.bookings}/${bookingId}/cancel`, {
            method: 'PUT'
        });
        
        showNotification('Booking cancelled successfully.', 'success');
        loadBookingHistory();
    } catch (error) {
        console.error('Failed to cancel booking:', error);
    }
}

// Delete a booking (permanent deletion)
async function deleteBooking(bookingId) {
    try {
        if (!confirm('Are you sure you want to permanently delete this booking? This action cannot be undone.')) {
            return;
        }
        
        // Note: This would require a DELETE endpoint in the backend
        // For now, we'll just show a message that this feature needs backend support
        showNotification('Delete functionality requires backend support. Contact administrator.', 'info');
        
        // Uncomment when backend DELETE endpoint is available:
        // await apiRequest(`${API_ENDPOINTS.bookings}/${bookingId}`, {
        //     method: 'DELETE'
        // });
        // showNotification('Booking deleted successfully.', 'success');
        // loadBookingHistory();
    } catch (error) {
        console.error('Failed to delete booking:', error);
    }
}

// Logout user
function logoutUser() {
    if (confirm('Are you sure you want to logout?')) {
        // Clear auth token
        localStorage.removeItem('user_token');
        // Redirect to login page
        window.location.href = '../auth/login.html';
    }
}

// Show notification
function showNotification(message, type = 'info') {
    notificationEl.textContent = message;
    notificationEl.className = 'notification';
    notificationEl.classList.add(type, 'show');
    
    setTimeout(() => {
        notificationEl.classList.remove('show');
    }, 3000);
}

// Initialize the dashboard when the page loads
document.addEventListener('DOMContentLoaded', initDashboard);