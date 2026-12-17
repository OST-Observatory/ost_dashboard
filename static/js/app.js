(() => {
	const basePath = (window.APP_CONFIG && window.APP_CONFIG.basePath) || '';
	const $ = (id) => document.getElementById(id);

	function formatDate(s) {
		if (!s) return '—';
		try {
			const d = new Date(s);
			// European format DD/MM/YYYY with 24h time
			return d.toLocaleString('en-GB', { hour12: false });
		} catch { return s; }
	}
	function fmtIntSecToHhMm(sec) {
		if (!sec || sec < 0) return '—';
		const h = Math.floor(sec/3600);
		const m = Math.floor((sec%3600)/60);
		return `${h}h ${m}m`;
	}
	function formatEndReason(reason) {
		const map = {
			release: 'Released',
			timeout: 'Timeout',
			force: 'Overwritten',
			normal: 'Ended',
			crash: 'Crash',
			manual: 'Ended by hand',
		};
		return map[reason] || reason || '—';
	}

	function fmtMinutes(mins) {
		if (!mins || mins <= 0) return '—';
		const h = Math.floor(mins/60);
		const m = mins % 60;
		if (h && m) return `${h}h ${m}m`;
		if (h) return `${h}h`;
		return `${m}m`;
	}
	function appendDotAndText(el, text) {
		const dot = document.createElement('span');
		dot.className = 'dot';
		el.appendChild(dot);
		el.appendChild(document.createTextNode(text));
	}

	function setStatusUnavailable(message) {
		const pill = $('status-pill');
		const txt = $('status-text');
		pill.classList.remove('ok', 'bad');
		pill.classList.add('warn');
		txt.textContent = message || 'Unavailable';
		$('last-refresh').textContent = 'Last refresh: failed';
	}

	function render(data) {
		const occupied = !!data.occupied;
		const pill = $('status-pill');
		const txt = $('status-text');
		pill.classList.remove('warn');
		pill.classList.toggle('ok', !occupied);
		pill.classList.toggle('bad', occupied);
		txt.textContent = occupied ? 'Occupied' : 'Free';

		$('sess-user').textContent = data.user || '—';
		$('sess-start').textContent = formatDate(data.start);
		$('sess-target').textContent = data.target || '—';
		$('sess-planned').textContent = formatDate(data.planned_end);
		$('sess-hb').textContent = formatDate(data.last_heartbeat);
		$('last-refresh').textContent = 'Last refresh: ' + new Date().toLocaleTimeString(undefined, { hour12: false });

		const hosts = data.hosts || {};
		const list = $('hosts-list');
		const empty = $('hosts-empty');
		list.innerHTML = '';
		const entries = Object.values(hosts);
		if (entries.length === 0) {
			empty.style.display = '';
		} else {
			empty.style.display = 'none';
			entries.forEach(h => {
				const li = document.createElement('li');
				const row = document.createElement('div');
				row.className = 'host-row';
				const idSpan = document.createElement('div');
				idSpan.className = 'host-id';
				idSpan.textContent = h.hostId || 'host';
				const chips = document.createElement('div');
				chips.className = 'chips';

				// severity helpers
				const now = Date.now();
				const lastMs = h.ts ? (new Date(h.ts)).getTime() : 0;
				const deltaSec = lastMs ? Math.max(0, Math.round((now - lastMs)/1000)) : null;
				const sev = (val, goodLow, warnHigh, invert=false) => {
					if (val === null || val === undefined) return 'warn';
					let v = Number(val);
					if (isNaN(v)) return 'warn';
					if (invert) v = 100 - v; // interpret "free %" as inverse load
					if (v <= goodLow) return 'ok';
					if (v <= warnHigh) return 'warn';
					return 'bad';
				};

				// Last seen
				const lastChip = document.createElement('span');
				lastChip.className = 'chip ' + (deltaSec === null ? 'warn' :
					(deltaSec <= 120 ? 'ok' : (deltaSec <= 300 ? 'warn' : 'bad')));
				appendDotAndText(lastChip, `Last: ${formatDate(h.ts)}`);
				chips.appendChild(lastChip);

				// OS
				const osChip = document.createElement('span');
				osChip.className = 'chip mono';
				osChip.textContent = `OS: ${h.osVersion || '—'}`;
				chips.appendChild(osChip);

				// Uptime
				const upChip = document.createElement('span');
				upChip.className = 'chip mono';
				upChip.textContent = `Uptime: ${fmtIntSecToHhMm(h.uptimeSec)}`;
				chips.appendChild(upChip);

				// CPU
				const cpu = Math.round(h.cpuPercent || 0);
				const cpuChip = document.createElement('span');
				cpuChip.className = 'chip ' + sev(cpu, 50, 80, false);
				appendDotAndText(cpuChip, `CPU: ${cpu}%`);
				chips.appendChild(cpuChip);

				// RAM
				const ram = Math.round(h.memPercent || 0);
				const ramChip = document.createElement('span');
				ramChip.className = 'chip ' + sev(ram, 50, 80, false);
				appendDotAndText(ramChip, `RAM: ${ram}%`);
				chips.appendChild(ramChip);

				// Disk C free (invert severity: low free -> worse)
				const cfree = Math.round(h.diskCPercent || 0);
				const diskChip = document.createElement('span');
				// good when free >= 30% (invert => load <= 70), warn 15-30, bad < 15
				// we implement via thresholds on free directly
				const diskSev = (val) => {
					if (val === null || val === undefined) return 'warn';
					const v = Number(val);
					if (isNaN(v)) return 'warn';
					if (v >= 30) return 'ok';
					if (v >= 15) return 'warn';
					return 'bad';
				};
				diskChip.className = 'chip ' + diskSev(cfree);
				appendDotAndText(diskChip, `C free: ${cfree}%`);
				chips.appendChild(diskChip);

				row.appendChild(idSpan);
				row.appendChild(chips);
				li.appendChild(row);
				list.appendChild(li);
			});
		}

		// Telescope chips (Telescope Status)
		const tel = data.telescope || {};
		const telList = $('tel-list');
		const telEmpty = $('tel-empty');
		telList.innerHTML = '';
		const telEntries = Object.values(tel);
		if (telEntries.length === 0) {
			telEmpty.style.display = '';
		} else {
			telEmpty.style.display = 'none';
			telEntries.forEach(t => {
				const li = document.createElement('li');
				const row = document.createElement('div');
				row.className = 'host-row';
				const idSpan = document.createElement('div');
				idSpan.className = 'host-id';
				idSpan.textContent = t.hostId || 'telescope';
				const chips = document.createElement('div');
				chips.className = 'chips';

				const lastChip = document.createElement('span');
				const lastMs = t.ts ? (new Date(t.ts)).getTime() : 0;
				const now = Date.now();
				const deltaSec = lastMs ? Math.max(0, Math.round((now - lastMs)/1000)) : null;
				lastChip.className = 'chip ' + (deltaSec === null ? 'warn' :
					(deltaSec <= 1200 ? 'ok' : (deltaSec <= 1800 ? 'warn' : 'bad'))); // 20min heartbeat target
				appendDotAndText(lastChip, `Last: ${formatDate(t.ts)}`);
				chips.appendChild(lastChip);

				// Parked
				if (t.atPark === true) {
					const p = document.createElement('span');
					p.className = 'chip warn';
					appendDotAndText(p, 'Parked');
					chips.appendChild(p);
				}

				const raChip = document.createElement('span');
				raChip.className = 'chip mono';
				raChip.textContent = `RA (J2000): ${Number.isFinite(t.raHours) ? t.raHours.toFixed(3) + 'h' : '—'}`;
				chips.appendChild(raChip);

				const decChip = document.createElement('span');
				decChip.className = 'chip mono';
				decChip.textContent = `Dec (J2000): ${Number.isFinite(t.decDeg) ? t.decDeg.toFixed(3) + '°' : '—'}`;
				chips.appendChild(decChip);

				// Alt/Az
				if (Number.isFinite(t.altDeg) || Number.isFinite(t.azDeg)) {
					const aa = document.createElement('span');
					aa.className = 'chip mono';
					const alt = Number.isFinite(t.altDeg) ? t.altDeg.toFixed(1) + '°' : '—';
					const az  = Number.isFinite(t.azDeg) ? t.azDeg.toFixed(1) + '°' : '—';
					aa.textContent = `Alt/Az: ${alt}/${az}`;
					chips.appendChild(aa);
				}

				if (t.tracking !== undefined && t.tracking !== null) {
					const trChip = document.createElement('span');
					const trackingOn = (t.atPark === true) ? false : !!t.tracking;
					trChip.className = 'chip ' + (trackingOn ? 'ok' : 'warn');
					appendDotAndText(trChip, trackingOn ? 'Tracking' : 'Tracking: Off');
					chips.appendChild(trChip);
				}
				if (t.slewing !== undefined && t.slewing !== null) {
					const slChip = document.createElement('span');
					slChip.className = 'chip ' + (t.slewing ? 'warn' : 'mono');
					appendDotAndText(slChip, t.slewing ? 'Slewing' : 'Idle');
					chips.appendChild(slChip);
				}
				if (t.isPulseGuiding !== undefined && t.isPulseGuiding !== null) {
					const pg = document.createElement('span');
					pg.className = 'chip ' + (t.isPulseGuiding ? 'warn' : 'mono');
					appendDotAndText(pg, t.isPulseGuiding ? 'Pulse guiding' : 'No pulse guide');
					chips.appendChild(pg);
				}
				if (t.sideOfPier) {
					const pier = document.createElement('span');
					pier.className = 'chip mono';
					pier.textContent = `Pier: ${t.sideOfPier}`;
					chips.appendChild(pier);
				}
				if (Number.isFinite(t.lst)) {
					const lst = document.createElement('span');
					lst.className = 'chip mono';
					const hrs = Math.floor(t.lst);
					const mins = Math.floor((t.lst - hrs) * 60);
					lst.textContent = `LST: ${String(hrs).padStart(2,'0')}:${String(mins).padStart(2,'0')}`;
					chips.appendChild(lst);
				}
				if (t.utc) {
					const utc = document.createElement('span');
					utc.className = 'chip mono';
					utc.textContent = `UTC: ${formatDate(t.utc)}`;
					chips.appendChild(utc);
				}

				row.appendChild(idSpan);
				row.appendChild(chips);
				li.appendChild(row);
				telList.appendChild(li);
			});
		}
	}

	function renderLogbook(data) {
		const body = $('logbook-body');
		const empty = $('logbook-empty');
		const summary = $('logbook-summary');
		if (!body) return;
		const entries = (data && data.entries) || [];
		const total = (data && data.total) || 0;
		if (summary) {
			const shown = entries.length;
			summary.textContent = shown === total
				? `Showing ${shown} session(s).`
				: `Showing ${shown} of ${total} session(s).`;
		}
		body.innerHTML = '';
		if (entries.length === 0) {
			if (empty) empty.hidden = false;
			return;
		}
		if (empty) empty.hidden = true;
		entries.forEach((e) => {
			const tr = document.createElement('tr');
			const cells = [
				formatDate(e.start),
				formatDate(e.end),
				fmtIntSecToHhMm(e.durationSec),
				e.user || '—',
				e.target || '—',
				formatEndReason(e.endReason),
			];
			cells.forEach((text, i) => {
				const td = document.createElement('td');
				td.textContent = text;
				if (i === 2) td.className = 'mono';
				tr.appendChild(td);
			});
			body.appendChild(tr);
		});
	}

	// Set once the session has expired, so the other poller does not fire a
	// second redirect while this one is already navigating away.
	let redirecting = false;

	function goToLogin() {
		if (redirecting) return true;
		redirecting = true;
		window.location.href = `${basePath}/login`;
		return true;
	}

	async function fetchLogbook() {
		try {
			const res = await fetch(`${basePath}/logbook`, { cache: 'no-store' });
			if (res.status === 401) return goToLogin();
			if (!res.ok) throw new Error(res.statusText);
			renderLogbook(await res.json());
		} catch (e) {
			console.error('logbook fetch failed', e);
			const summary = $('logbook-summary');
			if (summary) summary.textContent = 'Could not load session log.';
		}
	}

	async function fetchStatus() {
		try {
			const res = await fetch(`${basePath}/status`, { cache: 'no-store' });
			if (res.status === 401) return goToLogin();
			if (!res.ok) throw new Error(res.statusText);
			const data = await res.json();
			render(data);
		} catch (e) {
			console.error('status fetch failed', e);
			setStatusUnavailable('Unavailable');
		}
	}

	function refreshCameras() {
		const t = Date.now();
		['cam-outdoor', 'cam-indoor'].forEach((id) => {
			const img = $(id);
			if (!img) return;
			const base = img.getAttribute('src').split('?')[0];
			img.src = `${base}?t=${t}`;
		});
	}

	// --- OST_OCS instances (/api/v2) -------------------------------------------------------
	function chip(cls, text, dot = true) {
		const el = document.createElement('span');
		el.className = 'chip ' + cls;
		if (dot) appendDotAndText(el, text); else el.textContent = text;
		return el;
	}
	function fmtSilence(sec) {
		if (sec === null || sec === undefined) return 'never';
		if (sec < 120) return `${sec} s`;
		if (sec < 7200) return `${Math.round(sec / 60)} min`;
		return `${Math.round(sec / 3600)} h`;
	}
	function fmtNumber(v, digits, unit) {
		return Number.isFinite(v) ? `${v.toFixed(digits)}${unit}` : '—';
	}
	const taskStateClass = { exposing: 'ok', waiting: 'mono', paused: 'warn', error: 'bad' };
	const taskDetailClass = { waiting: 'warn', error: 'bad' };

	function renderInstances(data) {
		const list = $('ocs-list');
		const empty = $('ocs-empty');
		if (!list) return;
		const items = (data && data.instances) || [];
		list.innerHTML = '';
		empty.style.display = items.length ? 'none' : '';
		items.forEach((inst) => {
			const tile = document.createElement('div');
			tile.className = 'ocs-tile' + (inst.disturbed ? ' disturbed' : '');
			const st = inst.status || {};

			const head = document.createElement('div');
			head.className = 'ocs-tile-head';
			const h = document.createElement('h3');
			h.textContent = inst.instanceId;
			head.appendChild(h);
			head.appendChild(inst.disturbed
				? chip('bad', `Disturbed: no connection for ${fmtSilence(inst.secondsSinceLastSeen)}`)
				: chip('ok', `Online (${fmtSilence(inst.secondsSinceLastSeen)} ago)`));
			tile.appendChild(head);

			const chips = document.createElement('div');
			chips.className = 'chips';
			const s = inst.session;
			if (s) {
				chips.appendChild(chip('warn', `Session: ${(s.observers || []).join(', ')}`));
				chips.appendChild(chip('mono', `${s.sessionType}${s.project ? ' · ' + s.project : ''}`, false));
				if (s.plannedEnd) chips.appendChild(chip('mono', `Planned end: ${formatDate(s.plannedEnd)}`, false));
			} else {
				chips.appendChild(chip('mono', 'No session', false));
			}
			if (st.instrument) chips.appendChild(chip('mono', st.instrument, false));
			const m = st.mount;
			if (m) {
				const mountClass = m.connected === false ? 'bad' : (m.state === 'tracking' ? 'ok' : 'warn');
				chips.appendChild(chip(mountClass, `Mount: ${m.connected === false ? 'not reachable' : (m.state || '—')}`));
				chips.appendChild(chip('mono', `RA ${fmtNumber(m.raHours, 3, 'h')} Dec ${fmtNumber(m.decDeg, 2, '°')} (J2000)`, false));
				if (m.pierSide) chips.appendChild(chip('mono', `Pier: ${m.pierSide}`, false));
			}
			const c = st.clock;
			if (c && c.source) {
				// Computer clock of the instance (TimeBox II / NTP); not synchronised: frames are flagged in the header
				const sync = c.synchronised === true;
				let text = sync ? `Clock: ${c.source}` : `Clock not synchronised (${c.source})`;
				if (Number.isFinite(c.offsetMs)) text += `, ±${c.offsetMs.toFixed(1)} ms`;
				if (Number.isFinite(c.satellites)) text += `, ${c.satellites} sat.`;
				const clockChip = chip(sync ? 'ok' : 'bad', text);
				if (c.detail) clockChip.title = c.detail;
				chips.appendChild(clockChip);
			}
			if (st.safety && st.safety.state) {
				chips.appendChild(chip(st.safety.state === 'ok' ? 'ok' : 'bad', `Safety: ${st.safety.state}`));
			}
			tile.appendChild(chips);

			if (st.activity) {
				const act = document.createElement('div');
				act.className = 'ocs-activity';
				act.textContent = st.activity;
				tile.appendChild(act);
			}

			(st.backgroundTasks || []).forEach((t) => {
				const row = document.createElement('div');
				row.className = 'chips';
				row.appendChild(chip(taskStateClass[t.state] || 'mono', `${t.name}: ${t.state}`));
				if (Number.isFinite(t.framesSaved)) row.appendChild(chip('mono', `Frames: ${t.framesSaved} saved, ${t.framesDiscarded || 0} discarded`, false));
				if (Number.isFinite(t.setPointC)) row.appendChild(chip('mono', `Cooling ${fmtNumber(t.sensorC, 1, ' °C')} / ${fmtNumber(t.setPointC, 0, ' °C')}, ${fmtNumber(t.coolerPercent, 0, ' %')}`, false));
				if (t.lastFrameUtc) row.appendChild(chip('mono', `Last frame: ${formatDate(t.lastFrameUtc)}`, false));
				tile.appendChild(row);
				// The detail is a sentence (often an error cause with a path), not a label: a text line under the
				// chips instead of a pill. Not shown if the activity line already says the same (OCS 0.2.0 and earlier).
				if (t.detail && !(st.activity || '').includes(t.detail)) {
					const detail = document.createElement('div');
					detail.className = 'ocs-task-detail ' + (taskDetailClass[t.state] || '');
					detail.textContent = t.detail;
					detail.title = t.detail; // full text if the line is clamped
					tile.appendChild(detail);
				}
			});

			if (inst.preview && inst.preview.ts) {
				const img = document.createElement('img');
				img.className = 'ocs-preview';
				img.alt = `Last frame of ${inst.instanceId}`;
				img.loading = 'lazy';
				img.src = `${basePath}/api/v2/preview/${encodeURIComponent(inst.instanceId)}.jpg?t=${encodeURIComponent(inst.preview.ts)}`;
				tile.appendChild(img);
			}
			list.appendChild(tile);
		});
	}

	async function fetchInstances() {
		try {
			const res = await fetch(`${basePath}/api/v2/instances`, { cache: 'no-store' });
			if (res.status === 401) return goToLogin();
			if (!res.ok) throw new Error(res.statusText);
			renderInstances(await res.json());
		} catch (e) {
			console.error('instances fetch failed', e);
		}
	}

	// initial + poll
	fetchInstances();
	setInterval(fetchInstances, 15000);
	fetchStatus();
	fetchLogbook();
	setInterval(fetchStatus, 15000);
	setInterval(fetchLogbook, 15000);
	setInterval(refreshCameras, 2000);
})();


