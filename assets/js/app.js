(function() {
	const navToggle = document.getElementById('navToggle');
	const primaryNav = document.getElementById('primaryNav');
	const year = document.getElementById('year');

	if (year) {
		year.textContent = new Date().getFullYear();
	}

	if (navToggle && primaryNav) {
		navToggle.addEventListener('click', function() {
			const isOpen = primaryNav.classList.toggle('show');
			navToggle.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
		});
	}

	// Smooth scroll for on-page links
	document.addEventListener('click', function(e) {
		const target = e.target;
		if (!(target instanceof Element)) return;
		if (target.matches('a[href^="#"]')) {
			const hash = target.getAttribute('href');
			if (!hash || hash === '#') return;
			const section = document.querySelector(hash);
			if (!section) return;
			e.preventDefault();
			section.scrollIntoView({ behavior: 'smooth', block: 'start' });
			if (primaryNav && primaryNav.classList.contains('show')) {
				primaryNav.classList.remove('show');
				navToggle && navToggle.setAttribute('aria-expanded', 'false');
			}
		}
	});
})();

