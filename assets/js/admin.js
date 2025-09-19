(function(){
	const API_BASE = 'http://localhost:5000';
	const authHeader = () => ({ 'Content-Type': 'application/json', 'Authorization': `Bearer ${localStorage.getItem('admin_token') || ''}` });

	const logoutBtn = document.getElementById('logoutBtn');
	const token = localStorage.getItem('admin_token');
	if (!token) { window.location.replace('../auth/login.html'); return; }
	if (logoutBtn) logoutBtn.addEventListener('click', () => { localStorage.removeItem('admin_token'); window.location.replace('../auth/login.html'); });

	// Helpers
	async function api(method, path, body) {
		const res = await fetch(API_BASE + path, { method, headers: authHeader(), body: body ? JSON.stringify(body) : undefined });
		let data; try { data = await res.json(); } catch(_) { data = {}; }
		if (!res.ok) throw new Error(data.message || 'Request failed');
		return data;
	}
	function h(tag, attrs={}, children=[]) {
		const el = document.createElement(tag);
		Object.entries(attrs).forEach(([k,v])=>{ if (k==='class') el.className=v; else if (k==='html') el.innerHTML=v; else el.setAttribute(k,v); });
		if (children) {
			(Array.isArray(children) ? children : [children]).forEach(c=>{ 
				if (typeof c==='string') {
					el.appendChild(document.createTextNode(c)); 
				} else if (c && c.nodeType) {
					el.appendChild(c); 
				}
			});
		}
		return el;
	}

	// Stations
	const stationForm = document.getElementById('stationForm');
	const stationsList = document.getElementById('stationsList');
	function renderStations(items){
		stationsList.innerHTML='';
		if (items.length === 0) {
			stationsList.innerHTML = '<div class="empty-state"><div class="empty-state-icon">🏢</div><div class="empty-state-title">No Stations Found</div><div class="empty-state-description">No stations available in the system</div></div>';
			return;
		}
		const table = h('table', { class: 'table' });
		const thead = h('thead', {}, [ h('tr', {}, ['ID','Name','Location','Total','Avail','Type','Status','Actions'].map(t=>h('th',{},[t]))) ]);
		const tbody = h('tbody');
		items.forEach(s=>{
			const tr = h('tr');
			['station_id','station_name','location','total_slots','available_slots','charging_type','station_status'].forEach(k=> tr.appendChild(h('td',{},[String(s[k] ?? '')])));
			const actions = h('td',{},[
				(()=>{ const b=h('button',{class:'btn btn-outline btn-sm'} ,['Edit']); b.onclick=()=>fillStationForm(s); return b;})(),
				(()=>{ const b=h('button',{class:'btn btn-danger btn-sm'} ,['Delete']); b.onclick=()=>deleteStation(s.station_id); return b;})(),
			]);
			tr.appendChild(actions);
			tbody.appendChild(tr);
		});
		table.appendChild(thead); table.appendChild(tbody); stationsList.appendChild(table);
	}
	async function loadStations(){ const data = await api('GET','/api/stations'); renderStations(data.stations || data || []); }
	function fillStationForm(s){
		document.getElementById('station_id').value = s.station_id;
		document.getElementById('station_name').value = s.station_name;
		document.getElementById('location').value = s.location;
		document.getElementById('total_slots').value = s.total_slots;
		document.getElementById('charging_type').value = s.charging_type;
		document.getElementById('station_status').value = s.station_status;
	}
	async function deleteStation(id){ if (!confirm('Delete station?')) return; await api('DELETE', `/api/stations/${id}`); loadStations(); }

	// Slots
	const slotForm = document.getElementById('slotForm');
	const slotsList = document.getElementById('slotsList');
	function renderSlots(items){
		slotsList.innerHTML='';
		if (items.length === 0) {
			slotsList.innerHTML = '<div class="empty-state"><div class="empty-state-icon">🔌</div><div class="empty-state-title">No Slots Found</div><div class="empty-state-description">No slots available for this station</div></div>';
			return;
		}
		const table = h('table',{class:'table'});
		const thead = h('thead',{},[ h('tr',{}, ['ID','Station','Number','Status','Actions'].map(t=>h('th',{},[t]))) ]);
		const tbody = h('tbody');
		items.forEach(s=>{
			const tr=h('tr');
			['slot_id','station_id','slot_number','slot_status'].forEach(k=> tr.appendChild(h('td',{},[String(s[k] ?? '')])));
			const actions = h('td',{},[
				(()=>{ const b=h('button',{class:'btn btn-outline btn-sm'},['Edit']); b.onclick=()=>fillSlotForm(s); return b;})(),
				(()=>{ const b=h('button',{class:'btn btn-danger btn-sm'},['Delete']); b.onclick=()=>deleteSlot(s.slot_id); return b;})(),
			]);
			tr.appendChild(actions); tbody.appendChild(tr);
		});
		table.appendChild(thead); table.appendChild(tbody); slotsList.appendChild(table);
	}
	function fillSlotForm(s){
		document.getElementById('slot_id').value = s.slot_id;
		document.getElementById('slot_station_id').value = s.station_id;
		document.getElementById('slot_number').value = s.slot_number;
		document.getElementById('slot_status').value = s.slot_status;
	}
	async function loadSlots(){ 
		try {
			const data = await api('GET','/api/slots'); 
			renderSlots(data.slots || data || []); 
		} catch (error) {
			console.error('Failed to load slots:', error);
			slotsList.innerHTML = '<div class="empty-state"><div class="empty-state-icon">⚠️</div><div class="empty-state-title">Failed to Load Slots</div><div class="empty-state-description">Please try again later</div></div>';
		}
	}
	async function deleteSlot(id){ if (!confirm('Delete slot?')) return; await api('DELETE', `/api/slots/${id}`); loadSlots(); }

	// Pending Bookings
	const bookingsList = document.getElementById('bookingsList');
	function renderBookings(items){
		bookingsList.innerHTML='';
		if (items.length === 0) {
			bookingsList.innerHTML = '<div class="empty-state"><div class="empty-state-icon">📅</div><div class="empty-state-title">No Pending Bookings</div><div class="empty-state-description">All bookings have been processed</div></div>';
			return;
		}
		const table = h('table',{class:'table'});
		const thead = h('thead',{},[ h('tr',{}, ['Booking ID','User','Station','Slot','Date','Time','Status','Actions'].map(t=>h('th',{},[t]))) ]);
		const tbody = h('tbody');
		items.forEach(b=>{
			const tr=h('tr');
			const bookingDate = new Date(b.booking_date).toLocaleDateString();
			tr.appendChild(h('td',{},[`#${b.booking_id}`]));
			tr.appendChild(h('td',{},[b.user_name || `User ${b.user_id}`]));
			tr.appendChild(h('td',{},[b.station_name || `Station ${b.station_id}`]));
			tr.appendChild(h('td',{},[`Slot ${b.slot_number || b.slot_id}`]));
			tr.appendChild(h('td',{},[bookingDate]));
			tr.appendChild(h('td',{},[`${b.start_time} - ${b.end_time}`]));
			tr.appendChild(h('td',{},[h('span',{class:'badge badge-warning'},['pending'])]));
			const actions = h('td',{},[
				(()=>{ const a=h('button',{class:'btn btn-success btn-sm'},['✅ Approve']); a.onclick=()=>updateBooking(b.booking_id,'approve'); return a;})(),
				(()=>{ const r=h('button',{class:'btn btn-danger btn-sm'},['❌ Reject']); r.onclick=()=>updateBooking(b.booking_id,'reject'); return r;})(),
			]);
			tr.appendChild(actions); tbody.appendChild(tr);
		});
		table.appendChild(thead); table.appendChild(tbody); bookingsList.appendChild(table);
	}
	async function loadBookings(){ const data = await api('GET','/api/bookings/admin/pending'); renderBookings(data.bookings || data || []); }
	async function updateBooking(id, action){ 
		await api('PUT', `/api/bookings/admin/${id}/${action}`); 
		showNotification(`Booking ${action}d successfully`, 'success');
		loadBookings(); 
	}

	// Users
	const usersList = document.getElementById('usersList');
	function renderUsers(items){
		usersList.innerHTML='';
		if (items.length === 0) {
			usersList.innerHTML = '<div class="empty-state"><div class="empty-state-icon">👥</div><div class="empty-state-title">No Users Found</div><div class="empty-state-description">No users registered in the system</div></div>';
			return;
		}
		const table = h('table',{class:'table'});
		const thead = h('thead',{},[ h('tr',{}, ['ID','Name','Email','Role','Status','Blocked','Actions'].map(t=>h('th',{},[t]))) ]);
		const tbody = h('tbody');
		items.forEach(u=>{
			const tr=h('tr');
			tr.appendChild(h('td',{},[String(u.user_id)]));
			tr.appendChild(h('td',{},[u.name||'']));
			tr.appendChild(h('td',{},[u.email||'']));
			tr.appendChild(h('td',{},[u.role||'user']));
			tr.appendChild(h('td',{},[u.status||'active']));
			tr.appendChild(h('td',{},[String(u.is_blocked ? 'yes' : 'no')]));
			const actions = h('td',{},[
				(()=>{ const b=h('button',{class:'btn btn-warning btn-sm'},[u.is_blocked?'Unblock':'Block']); b.onclick=()=>toggleBlock(u); return b;})(),
				(()=>{ const up=h('button',{class:'btn btn-outline btn-sm'},['Update']); up.onclick=()=>updateUser(u); return up;})(),
				(()=>{ const d=h('button',{class:'btn btn-danger btn-sm'},['Delete']); d.onclick=()=>deleteUser(u.user_id); return d;})(),
			]);
			tr.appendChild(actions); tbody.appendChild(tr);
		});
		table.appendChild(thead); table.appendChild(tbody); usersList.appendChild(table);
	}
	async function loadUsers(){ const data = await api('GET','/api/admins/users'); renderUsers(data.users || data || []); }
	async function toggleBlock(u){ const path = `/api/admins/users/${u.is_blocked?'unblock':'block'}/${u.user_id}`; await api('PUT', path); loadUsers(); }
	async function updateUser(u){
		const role = prompt('Role (user/admin):', u.role||'user'); if (!role) return;
		const status = prompt('Status (active/inactive):', u.status||'active'); if (!status) return;
		await api('PUT', `/api/admins/users/update/${u.user_id}`, { role, status });
		loadUsers();
	}
	async function deleteUser(id){ if (!confirm('Delete user?')) return; await api('DELETE', `/api/admins/users/delete/${id}`); loadUsers(); }

	// Initial loads

	async function loadOverview(){
		try {
			const [stations, pending, users] = await Promise.all([
				api('GET','/api/stations'),
				api('GET','/api/bookings/admin/pending'),
				api('GET','/api/admins/users')
			]);
			const wrap = document.getElementById('overviewStats');
			const countStations = (stations.stations || stations || []).length;
			const countPending = (pending.bookings || pending || []).length;
			const countUsers = (users.users || users || []).length;
			wrap.innerHTML = '';
			const table = h('table',{class:'table'});
			const tbody = h('tbody');
			[['Stations',countStations],['Pending bookings',countPending],['Users',countUsers]].forEach(([k,v])=>{
				const tr=h('tr'); tr.appendChild(h('td',{},[k])); tr.appendChild(h('td',{},[String(v)])); tbody.appendChild(tr);
			});
			table.appendChild(tbody); wrap.appendChild(table);
		} catch(err){ console.error(err); }
	}

	async function loadHistory(){
		try {
			const userId = document.getElementById('history_user_id').value;
			// Get all bookings (pending, approved, rejected, cancelled)
			const data = await api('GET', '/api/bookings/admin/pending');
			const items = data.bookings || data || [];
			const list = document.getElementById('historyList');
			list.innerHTML='';
			
			if (items.length === 0) {
				list.innerHTML = '<div class="empty-state"><div class="empty-state-icon">📋</div><div class="empty-state-title">No Booking History</div><div class="empty-state-description">No bookings found in the system</div></div>';
				return;
			}
			
			const table = h('table',{class:'table'});
			const thead = h('thead',{},[ h('tr',{}, ['Booking ID','User','Station','Slot','Date','Time','Status','Payment','Actions'].map(t=>h('th',{},[t]))) ]);
			const tbody = h('tbody');
			
			items.filter(b=> !userId || String(b.user_id)===String(userId)).forEach(b=>{
				const tr=h('tr');
				const bookingDate = new Date(b.booking_date).toLocaleDateString();
				
				// Status badge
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
				
				tr.appendChild(h('td',{},[`#${b.booking_id}`]));
				tr.appendChild(h('td',{},[b.user_name || `User ${b.user_id}`]));
				tr.appendChild(h('td',{},[b.station_name || `Station ${b.station_id}`]));
				tr.appendChild(h('td',{},[`Slot ${b.slot_number || b.slot_id}`]));
				tr.appendChild(h('td',{},[bookingDate]));
				tr.appendChild(h('td',{},[`${b.start_time} - ${b.end_time}`]));
				tr.appendChild(h('td',{},[h('span',{class:`badge ${getStatusBadgeClass(b.booking_status || 'pending')}`},[b.booking_status || 'pending'])]));
				tr.appendChild(h('td',{},[h('span',{class:`badge ${getPaymentBadgeClass(b.payment_status || 'pending')}`},[b.payment_status || 'pending'])]));
				
				// Actions
				const actions = h('td',{},[
					(()=>{ 
						const deleteBtn = h('button',{class:'btn btn-danger btn-sm'},['🗑️ Delete']); 
						deleteBtn.onclick = () => deleteBookingHistory(b.booking_id); 
						return deleteBtn;
					})()
				]);
				tr.appendChild(actions);
				tbody.appendChild(tr);
			});
			table.appendChild(thead); table.appendChild(tbody); list.appendChild(table);
		} catch (error) {
			console.error('Failed to load history:', error);
			document.getElementById('historyList').innerHTML = '<div class="empty-state"><div class="empty-state-icon">⚠️</div><div class="empty-state-title">Failed to Load History</div><div class="empty-state-description">Please try again later</div></div>';
		}
	}
	
	// Delete booking history
	async function deleteBookingHistory(bookingId) {
		if (!confirm('Are you sure you want to permanently delete this booking from history? This action cannot be undone.')) {
			return;
		}
		try {
			// Note: This would require a DELETE endpoint in the backend
			showNotification('Delete functionality requires backend support. Contact system administrator.', 'info');
			
			// Uncomment when backend DELETE endpoint is available:
			// await api('DELETE', `/api/bookings/admin/${bookingId}`);
			// showNotification('Booking deleted from history', 'success');
			// loadHistory(); // Reload history
		} catch (error) {
			console.error('Failed to delete booking:', error);
			showNotification('Failed to delete booking', 'error');
		}
	}
	
	// Show notification function
	function showNotification(message, type = 'info') {
		// Create notification element if it doesn't exist
		let notification = document.getElementById('notification');
		if (!notification) {
			notification = document.createElement('div');
			notification.id = 'notification';
			notification.className = 'notification';
			document.body.appendChild(notification);
		}
		
		notification.textContent = message;
		notification.className = `notification ${type} show`;
		
		setTimeout(() => {
			notification.classList.remove('show');
		}, 3000);
	}

	// Tab switching functionality
	const sections = {
		overview: document.getElementById('overviewSection'),
		stations: document.getElementById('stationsSection'),
		slots: document.getElementById('slotsSection'),
		bookings: document.getElementById('bookingsSection'),
		users: document.getElementById('usersSection'),
		history: document.getElementById('historySection')
	};
	
	// Debug: Log found sections
	console.log('Found sections:', sections);
	Object.entries(sections).forEach(([key, element]) => {
		console.log(`Section ${key}:`, element ? 'Found' : 'Not found');
	});

	function showTab(tab) {
		console.log('Switching to tab:', tab);
		
		// Hide all sections
		Object.entries(sections).forEach(([key, element]) => {
			if (element) {
				if (key === tab) {
					element.style.display = 'block';
					element.classList.add('active');
					console.log('Showing section:', key);
				} else {
					element.style.display = 'none';
					element.classList.remove('active');
				}
			} else {
				console.log('Section not found:', key);
			}
		});
		
		// Update active nav link
		document.querySelectorAll('.nav-link').forEach(link => {
			const isActive = link.getAttribute('data-tab') === tab;
			link.classList.toggle('active', isActive);
			if (isActive) {
				console.log('Active nav link:', link.textContent);
			}
		});
	}

	// Add click event listeners to nav links
	document.querySelectorAll('.nav-link').forEach(link => {
		link.addEventListener('click', (e) => {
			e.preventDefault();
			const tab = link.getAttribute('data-tab');
			if (tab) {
				showTab(tab);
			}
		});
	});

	// Event listeners for forms
	if (stationForm) {
		stationForm.addEventListener('submit', async (e) => {
			e.preventDefault();
			const submitBtn = stationForm.querySelector('button[type="submit"]');
			const formData = new FormData(stationForm);
			const data = Object.fromEntries(formData);
			
			// Validate required fields
			if (!data.station_name || !data.location || !data.total_slots || !data.charging_type || !data.station_status) {
				showNotification('Please fill in all required fields', 'error');
				return;
			}
			
			// Add loading state
			submitBtn.classList.add('loading');
			submitBtn.disabled = true;
			
			try {
				if (data.station_id) {
					await api('PUT', `/api/stations/${data.station_id}`, data);
					showNotification('Station updated successfully', 'success');
				} else {
					await api('POST', '/api/stations', data);
					showNotification('Station created successfully', 'success');
				}
				stationForm.reset();
				loadStations();
			} catch (error) {
				console.error('Station save error:', error);
				showNotification(`Failed to save station: ${error.message}`, 'error');
			} finally {
				// Remove loading state
				submitBtn.classList.remove('loading');
				submitBtn.disabled = false;
			}
		});
	}

	// Reset button handlers
	const resetStationBtn = document.getElementById('resetStation');
	if (resetStationBtn) {
		resetStationBtn.addEventListener('click', () => {
			stationForm.reset();
			document.getElementById('station_id').value = '';
		});
	}

	const resetSlotBtn = document.getElementById('resetSlot');
	if (resetSlotBtn) {
		resetSlotBtn.addEventListener('click', () => {
			slotForm.reset();
			document.getElementById('slot_id').value = '';
		});
	}

	if (slotForm) {
		slotForm.addEventListener('submit', async (e) => {
			e.preventDefault();
			const submitBtn = slotForm.querySelector('button[type="submit"]');
			const formData = new FormData(slotForm);
			const data = Object.fromEntries(formData);
			
			// Validate required fields
			if (!data.station_id || !data.slot_number || !data.slot_status) {
				showNotification('Please fill in all required fields', 'error');
				return;
			}
			
			// Add loading state
			submitBtn.classList.add('loading');
			submitBtn.disabled = true;
			
			try {
				if (data.slot_id) {
					await api('PUT', `/api/slots/${data.slot_id}`, data);
					showNotification('Slot updated successfully', 'success');
				} else {
					await api('POST', '/api/slots', data);
					showNotification('Slot created successfully', 'success');
				}
				slotForm.reset();
				loadSlots();
			} catch (error) {
				console.error('Slot save error:', error);
				showNotification(`Failed to save slot: ${error.message}`, 'error');
			} finally {
				// Remove loading state
				submitBtn.classList.remove('loading');
				submitBtn.disabled = false;
			}
		});
	}

	// Load slots button
	const loadSlotsBtn = document.getElementById('loadSlots');
	if (loadSlotsBtn) {
		loadSlotsBtn.addEventListener('click', () => {
			loadSlots();
		});
	}

	// History button
	const historyBtn = document.getElementById('loadHistory');
	if (historyBtn) historyBtn.addEventListener('click', loadHistory);

	// Initialize dashboard
	showTab('overview');
	loadOverview();
	loadStations();
	loadSlots();
	loadBookings();
	loadUsers();
})();

