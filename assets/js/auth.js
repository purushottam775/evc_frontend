(function() {
	const year = document.getElementById('year');
	if (year) year.textContent = new Date().getFullYear();

	const CONFIG = {
		API_BASE: 'http://localhost:5000',
		endpoints: {
			user: { login: '/api/users/login', signup: '/api/users/register' },
			admin: { login: '/api/admins/login', signup: '/api/admins/register' }
		}
	};

	function getSelectedRole(form) {
		const role = new FormData(form).get('role');
		return role === 'admin' ? 'admin' : 'user';
	}

	function showErrors(form, errors) {
		Object.entries(errors).forEach(([field, message]) => {
			const small = form.querySelector(`.error[data-for="${field}"]`);
			if (small) small.textContent = message || '';
		});
	}

	// Toggle password visibility for any element with .toggle-pass
	document.addEventListener('click', function(e){
		const el = e.target;
		if (!(el instanceof Element)) return;
		if (!el.classList.contains('toggle-pass')) return;
		const targetId = el.getAttribute('data-target');
		if (!targetId) return;
		const input = document.getElementById(targetId);
		if (!input) return;
		const isPw = input.getAttribute('type') === 'password';
		input.setAttribute('type', isPw ? 'text' : 'password');
		el.textContent = isPw ? '🙈' : '👁️';
	});

	async function apiPost(url, payload) {
		const res = await fetch(url, {
			method: 'POST',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify(payload)
		});
		let data;
		try { data = await res.json(); } catch (_) { data = {}; }
		if (!res.ok) {
			throw new Error(data.message || 'Request failed');
		}
		return data;
	}

	function toggleRoleBlocks(role) {
		document.querySelectorAll('[data-admin-only]').forEach(el => {
			el.style.display = role === 'admin' ? '' : 'none';
		});
		document.querySelectorAll('[data-user-only]').forEach(el => {
			el.style.display = role === 'user' ? '' : 'none';
		});
		
		// Clear any existing errors when switching roles
		showErrors(signupForm, {});
	}

	// Login form
	const loginForm = document.getElementById('loginForm');
	if (loginForm) {
		loginForm.addEventListener('change', function(e) {
			if (e.target && e.target.name === 'role') {
				// nothing to toggle on login yet, keep for parity
			}
		});
		loginForm.addEventListener('submit', async function(e) {
			e.preventDefault();
			showErrors(loginForm, { email: '', password: '' });
			const role = getSelectedRole(loginForm);
			const email = loginForm.email.value.trim();
			const password = loginForm.password.value;
			if (!email) return showErrors(loginForm, { email: 'Email is required' });
			if (!password || password.length < 6) return showErrors(loginForm, { password: 'Min 6 characters' });

			try {
				const url = CONFIG.API_BASE + CONFIG.endpoints[role].login;
				const res = await apiPost(url, { email, password });
				const token = res.token || res.accessToken || res.data?.token;
				if (token) localStorage.setItem(`${role}_token`, token);
				window.location.href = role === 'admin' ? '../admin/dashboard.html' : '../user/dashboard.html';
			} catch (err) {
				showErrors(loginForm, { password: err.message });
			}
		});
	}

	// Signup form
	const signupForm = document.getElementById('signupForm');
	const signupUserForm = document.getElementById('signupUserForm');
	const signupAdminForm = document.getElementById('signupAdminForm');

	// Combined role-based page (old)
	if (signupForm) {
		function applyRoleUI() {
			const role = getSelectedRole(signupForm);
			toggleRoleBlocks(role);
		}
		applyRoleUI();
		signupForm.addEventListener('change', function(e) {
			if (e.target && e.target.name === 'role') applyRoleUI();
		});

		signupForm.addEventListener('submit', async function(e) {
			e.preventDefault();
			const role = getSelectedRole(signupForm);
			const form = new FormData(signupForm);
			const payload = {
				name: form.get('name')?.toString().trim(),
				email: form.get('email')?.toString().trim(),
				password: form.get('password')?.toString(),
			};
			if (role === 'user') {
				const phone = form.get('phone_number')?.toString().trim() || '';
				const vnum = form.get('vehicle_number')?.toString().trim() || '';
				const vtype = form.get('vehicle_type')?.toString().trim() || '';
				// Conform exactly to schema field names
				if (phone) payload.phone_number = phone.slice(0, 15);
				if (vnum) payload.vehicle_number = vnum.slice(0, 20);
				if (vtype) payload.vehicle_type = vtype.slice(0, 50);
			}
			if (role === 'admin') {
				let adminRole = (form.get('adminRole')?.toString() || '').toLowerCase();
				if (adminRole === 'super admin' || adminRole === 'station manager') {
					payload.role = adminRole; // exact strings per CHECK constraint
				} else {
					return showErrors(signupForm, { adminRole: 'Role must be Super Admin or Station Manager' });
				}
			}

			showErrors(signupForm, { name: '', email: '', password: '', confirm: '' });
			if (!payload.name) return showErrors(signupForm, { name: 'Required' });
			if (!payload.email) return showErrors(signupForm, { email: 'Required' });
			if (!payload.password || payload.password.length < 6) return showErrors(signupForm, { password: 'Min 6 characters' });
			if (signupForm.confirm.value !== payload.password) return showErrors(signupForm, { confirm: 'Passwords do not match' });

			// Client-side limits per schema
			if (payload.phone_number && payload.phone_number.length > 15) return showErrors(signupForm, { phone_number: 'Phone number must be 15 characters or less' });
			if (payload.vehicle_number && payload.vehicle_number.length > 20) return showErrors(signupForm, { vehicle_number: 'Vehicle number must be 20 characters or less' });
			if (payload.vehicle_type && payload.vehicle_type.length > 50) return showErrors(signupForm, { vehicle_type: 'Vehicle type must be 50 characters or less' });
			
			// Additional validation for admin role
			if (role === 'admin' && !payload.role) {
				return showErrors(signupForm, { adminRole: 'Please select an admin role' });
			}

			try {
				const url = CONFIG.API_BASE + CONFIG.endpoints[role].signup;
				await apiPost(url, payload);
				window.location.href = './login.html';
			} catch (err) {
				showErrors(signupForm, { email: err.message });
			}
		});
	}

	// Dedicated User signup page
	if (signupUserForm) {
		signupUserForm.addEventListener('submit', async function(e) {
			e.preventDefault();
			const form = new FormData(signupUserForm);
			const payload = {
				name: form.get('name')?.toString().trim(),
				email: form.get('email')?.toString().trim(),
				password: form.get('password')?.toString(),
			};
			const phone = form.get('phone_number')?.toString().trim() || '';
			const vtype = form.get('vehicle_type')?.toString().trim() || '';
			const vnum  = form.get('vehicle_number')?.toString().trim() || '';
			if (phone) payload.phone_number = phone.slice(0,15);
			if (vtype) payload.vehicle_type = vtype.slice(0,50);
			if (vnum)  payload.vehicle_number = vnum.slice(0,20);

			if (!payload.name) return showErrors(signupUserForm, { name: 'Required' });
			if (!payload.email) return showErrors(signupUserForm, { email: 'Required' });
			if (!payload.password || payload.password.length < 6) return showErrors(signupUserForm, { password: 'Min 6 characters' });

			try {
				await apiPost(CONFIG.API_BASE + CONFIG.endpoints.user.signup, payload);
				window.location.href = './login.html';
			} catch (err) {
				showErrors(signupUserForm, { email: err.message });
			}
		});
	}

	// Dedicated Admin signup page
	if (signupAdminForm) {
		signupAdminForm.addEventListener('submit', async function(e) {
			e.preventDefault();
			const form = new FormData(signupAdminForm);
			let role = (form.get('adminRole')?.toString() || '').toLowerCase();
			if (role !== 'super admin' && role !== 'station manager') {
				return showErrors(signupAdminForm, { adminRole: 'Role must be Super Admin or Station Manager' });
			}
			const payload = {
				name: form.get('name')?.toString().trim(),
				email: form.get('email')?.toString().trim(),
				password: form.get('password')?.toString(),
				role
			};
			if (!payload.name) return showErrors(signupAdminForm, { name: 'Required' });
			if (!payload.email) return showErrors(signupAdminForm, { email: 'Required' });
			if (!payload.password || payload.password.length < 6) return showErrors(signupAdminForm, { password: 'Min 6 characters' });

			try {
				await apiPost(CONFIG.API_BASE + CONFIG.endpoints.admin.signup, payload);
				window.location.href = './login.html';
			} catch (err) {
				showErrors(signupAdminForm, { email: err.message });
			}
		});
	}
})();

