(function () {
  "use strict";

  requestAnimationFrame(() => requestAnimationFrame(() => document.documentElement.classList.add("is-painted")));

  document.querySelectorAll(".blobs").forEach((box) => {
    const urls = [...box.querySelectorAll(".blob")]
      .map((b) => getComputedStyle(b, "::before").backgroundImage.match(/url\(["']?([^"')]+)/))
      .filter(Boolean)
      .map((m) => m[1]);
    const ready = () => requestAnimationFrame(() => requestAnimationFrame(() => box.classList.add("is-ready")));
    Promise.all(urls.map((u) => { const img = new Image(); img.src = u; return img.decode().catch(() => {}); })).then(ready);
    setTimeout(() => box.classList.add("is-ready"), 3000);
  });

  const KZ = /^\/kz(\/|$)/.test(location.pathname);

  const initAuth = () => {
    const form = document.querySelector("[data-auth-form]");
    if (!form) return;

    const codeForm = document.querySelector("[data-code-form]");
    const contactForm = document.querySelector("[data-contact-form]");
    const iinForm = document.querySelector("[data-iin-form]");
    const complete = document.querySelector("[data-complete]");
    const loader = document.querySelector("[data-loader]");
    const loginProgress = document.querySelector("[data-login-progress]");
    const screens = [form, codeForm, contactForm, iinForm, complete, loginProgress];

    const showScreen = (el) => {
      clearInterval(timerId);
      setLoading(false);
      screens.forEach((s) => { s.hidden = s !== el; });
    };

    const showFor = (root, kind) => {
      root.querySelectorAll("[data-for]").forEach((el) => { el.hidden = el.dataset.for !== kind; });
    };

    const setLoading = (on) => { loader.hidden = !on; };

    const digitsOf = (value) => {
      let d = value.replace(/\D/g, "");
      if (d.length > 10 && (d[0] === "7" || d[0] === "8")) d = d.slice(1);
      else if (value.trim().startsWith("+7")) d = d.slice(1);
      return d.replace(/^8+/, "").slice(0, 10);
    };

    const format = (d) => {
      if (!d) return "";
      let out = "+7 (" + d.slice(0, 3);
      if (d.length > 3) out += ") " + d.slice(3, 6);
      if (d.length > 6) out += "-" + d.slice(6, 8);
      if (d.length > 8) out += "-" + d.slice(8, 10);
      return out;
    };

    const isPhone = (d) => d.length === 10 && d[0] === "7";
    const isEmail = (v) => /^[^\s@]+@[^\s@.]+(\.[^\s@.]+)*\.[a-zа-я]{2,}$/i.test(v);

    const makeField = (label) => {
      const kind = label.dataset.field;
      const input = label.querySelector("input");
      const errors = [...label.querySelectorAll("[data-error]")];
      const f = {
        kind,
        input,
        value: () => (kind === "phone" ? "+7" + digitsOf(input.value) : input.value.trim()),
        valid: () => (kind === "phone" ? isPhone(digitsOf(input.value)) : isEmail(input.value.trim())),
        empty: () => !input.value.trim(),
        setError: (name) => {
          label.classList.toggle("is-error", Boolean(name));
          errors.forEach((el) => { el.hidden = el.dataset.error !== name; });
          input.setAttribute("aria-invalid", name ? "true" : "false");
        },
        fill: (v) => {
          input.value = kind === "phone" ? format(digitsOf(v)) : v;
          input.dispatchEvent(new Event("input"));
        },
      };

      if (kind === "phone") {
        const caretAfter = (n) => {
          if (n === 0) return Math.min(4, input.value.length);
          let seen = 0;
          for (let i = 4; i < input.value.length; i++) {
            if (/\d/.test(input.value[i]) && ++seen === n) return i + 1;
          }
          return input.value.length;
        };

        input.addEventListener("keydown", (e) => {
          if (e.key !== "Backspace" || input.selectionStart !== input.selectionEnd) return;
          const pos = input.selectionStart;
          if (pos <= 4 || /\d/.test(input.value[pos - 1])) return;
          e.preventDefault();
          const d = digitsOf(input.value);
          const before = (input.value.slice(4, pos).match(/\d/g) || []).length;
          if (before === 0) return;
          input.value = format(d.slice(0, before - 1) + d.slice(before));
          const caret = caretAfter(before - 1);
          input.setSelectionRange(caret, caret);
          input.dispatchEvent(new Event("input"));
        });
      }

      input.addEventListener("input", () => {
        if (kind === "phone") input.value = format(digitsOf(input.value));
        f.setError("");
      });

      input.addEventListener("blur", () => {
        if (!f.empty() && !f.valid()) f.setError("format");
      });

      return f;
    };

    const makeForm = (el, eventName) => {
      const fields = {};
      el.querySelectorAll("[data-field]").forEach((label) => { fields[label.dataset.field] = makeField(label); });
      const submit = el.querySelector("[data-submit]");
      const alert = el.querySelector("[data-alert]");
      const tabs = [...el.querySelectorAll("[data-tab]")];
      const ctl = { channel: "phone", fields };

      ctl.current = () => fields[ctl.channel];
      ctl.refresh = () => { submit.disabled = !ctl.current().valid(); };
      ctl.setAlert = (on) => { if (alert) alert.hidden = !on; };
      ctl.setError = (name) => { ctl.current().setError(name); if (name) submit.disabled = true; };
      ctl.setChannel = (kind) => {
        ctl.channel = kind;
        showFor(el, kind);
        tabs.forEach((t) => {
          const on = t.dataset.tab === kind;
          t.classList.toggle("is-active", on);
          t.setAttribute("aria-selected", on ? "true" : "false");
        });
        ctl.setAlert(false);
        ctl.refresh();
      };

      Object.values(fields).forEach((f) => f.input.addEventListener("input", () => { ctl.setAlert(false); ctl.refresh(); }));

      tabs.forEach((t) => t.addEventListener("click", () => {
        ctl.setChannel(t.dataset.tab);
        ctl.current().input.focus();
      }));

      el.addEventListener("submit", (e) => {
        e.preventDefault();
        const f = ctl.current();
        if (!f.valid()) { ctl.setError("format"); return; }
        el.dispatchEvent(new CustomEvent(eventName, { detail: { channel: ctl.channel, value: f.value() } }));
      });

      return ctl;
    };

    const start = makeForm(form, "auth:submit");
    const contact = makeForm(contactForm, "auth:contact");
    const tabsBox = form.querySelector("[data-auth-tabs]");
    start.setChannel("phone");

    const enableEmail = () => {
      tabsBox.hidden = false;
      start.setChannel("email");
    };

    const digits = [...codeForm.querySelectorAll(".code__digit")];
    const codeSubmit = codeForm.querySelector("[data-code-submit]");
    const resend = codeForm.querySelector("[data-resend]");
    const resendTimer = codeForm.querySelector("[data-resend-timer]");
    const changeContact = codeForm.querySelector("[data-change]");
    const codeBox = codeForm.querySelector(".code");
    const codeError = codeForm.querySelector("[data-code-error]");
    const codeAlert = codeForm.querySelector("[data-code-alert]");

    const CODE_STATES = {
      wrong: { error: KZ ? "Код қате. Қайталап көріңіз." : "Неверный код. Попробуйте ещё раз." },
      expired: { error: KZ ? "Кодтың жарамдылық мерзімі өтті" : "Срок действия кода истёк", button: KZ ? "Жаңа кодты алу" : "Получить новый код", clear: true },
      server: { alert: true, button: KZ ? "Қайталап көру" : "Попробовать ещё раз" },
    };
    let codeState = "";
    let ctx = { channel: "phone", value: "", purpose: "login" };

    const RESEND_SECONDS = 59;
    let timerId = 0;

    const startTimer = () => {
      clearInterval(timerId);
      let left = RESEND_SECONDS;
      const tick = () => { resendTimer.textContent = KZ ? " (" + left + " сек кейін)" : " (через " + left + " сек)"; };
      resend.disabled = true;
      tick();
      timerId = setInterval(() => {
        left -= 1;
        if (left > 0) { tick(); return; }
        clearInterval(timerId);
        resendTimer.textContent = "";
        resend.disabled = false;
      }, 1000);
    };

    const isCodeFull = () => digits.every((el) => el.value);

    const setCodeState = (name) => {
      const s = CODE_STATES[name] || {};
      codeState = CODE_STATES[name] ? name : "";
      setLoading(false);
      if (s.clear) digits.forEach((el) => { el.value = ""; });
      codeBox.classList.toggle("is-error", name === "wrong");
      codeError.hidden = !s.error;
      codeError.textContent = s.error || "";
      codeAlert.hidden = !s.alert;
      codeSubmit.textContent = s.button || (KZ ? "Жалғастыру" : "Продолжить");
      codeSubmit.disabled = s.button ? false : name === "wrong" || !isCodeFull();
      resend.hidden = Boolean(s.button);
      if (s.button) clearInterval(timerId);
    };

    const showCode = (next) => {
      ctx = { ...ctx, ...next };
      showScreen(codeForm);
      showFor(codeForm, ctx.channel);
      digits.forEach((el) => { el.value = ""; });
      setCodeState("");
      startTimer();
      digits[0].focus();
    };

    const showStart = () => {
      showScreen(form);
      start.current().input.focus();
    };

    const showContact = (channel) => {
      ctx = { ...ctx, purpose: "contact" };
      showScreen(contactForm);
      contact.setChannel(channel);
      contact.current().input.focus();
    };

    const codeValue = () => digits.map((el) => el.value).join("");

    const fillFrom = (startAt, text) => {
      const chars = text.replace(/\D/g, "").split("");
      let i = startAt;
      chars.forEach((ch) => { if (i < digits.length) digits[i++].value = ch; });
      digits[Math.min(i, digits.length - 1)].focus();
      if (codeState === "wrong" || codeState === "expired") setCodeState("");
      codeSubmit.disabled = codeState !== "server" && !isCodeFull();
    };

    digits.forEach((el, i) => {
      el.addEventListener("input", () => {
        const v = el.value;
        el.value = "";
        fillFrom(i, v);
      });

      el.addEventListener("keydown", (e) => {
        if (e.key === "Backspace" && !el.value && i > 0) {
          digits[i - 1].value = "";
          digits[i - 1].focus();
          if (codeState === "wrong") setCodeState("");
          codeSubmit.disabled = codeState !== "server";
          e.preventDefault();
        }
        if (e.key === "ArrowLeft" && i > 0) digits[i - 1].focus();
        if (e.key === "ArrowRight" && i < digits.length - 1) digits[i + 1].focus();
      });

      el.addEventListener("paste", (e) => {
        e.preventDefault();
        fillFrom(i, (e.clipboardData || window.clipboardData).getData("text"));
      });

      el.addEventListener("focus", () => el.select());
    });

    const requestNewCode = () => {
      setCodeState("");
      startTimer();
      digits[0].focus();
      codeForm.dispatchEvent(new CustomEvent("auth:resend", { detail: { ...ctx } }));
    };

    codeForm.addEventListener("submit", (e) => {
      e.preventDefault();
      if (codeState === "expired") { requestNewCode(); return; }
      const code = codeValue();
      if (code.length !== digits.length) return;
      setCodeState("");
      codeForm.dispatchEvent(new CustomEvent("auth:verify", { detail: { ...ctx, code } }));
    });

    resend.addEventListener("click", requestNewCode);

    changeContact.addEventListener("click", () => {
      if (ctx.purpose === "contact") showContact(ctx.channel);
      else showStart();
    });

    const showLoginProgress = () => showScreen(loginProgress);

    const iinField = iinForm.querySelector("[data-iin-field]");
    const iinInput = iinForm.querySelector("[data-iin]");
    const iinError = iinForm.querySelector("[data-iin-error]");
    const iinSubmit = iinForm.querySelector("[data-iin-submit]");
    const IIN_ERROR = iinError.textContent;

    const iinChecksum = (d, w) => d.slice(0, 11).split("").reduce((s, n, i) => s + n * w[i], 0) % 11;

    const isValidIin = (d) => {
      if (!/^\d{12}$/.test(d)) return false;
      if (window.flexAuthMock) return d !== "000000000000";
      let c = iinChecksum(d, [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]);
      if (c === 10) c = iinChecksum(d, [3, 4, 5, 6, 7, 8, 9, 10, 11, 1, 2]);
      return c !== 10 && c === Number(d[11]);
    };

    const setIinError = (text) => {
      iinField.classList.toggle("is-error", Boolean(text));
      iinError.hidden = !text;
      iinError.textContent = text || IIN_ERROR;
      iinInput.setAttribute("aria-invalid", text ? "true" : "false");
      if (text) iinSubmit.disabled = true;
    };

    const showRegistration = () => {
      showScreen(iinForm);
      iinInput.focus();
    };

    iinInput.addEventListener("input", () => {
      iinInput.value = iinInput.value.replace(/\D/g, "").slice(0, 12);
      setIinError("");
      iinSubmit.disabled = !isValidIin(iinInput.value);
    });

    iinInput.addEventListener("blur", () => {
      const v = iinInput.value;
      if (v.length === 12 && !isValidIin(v)) setIinError(IIN_ERROR);
    });

    iinForm.addEventListener("submit", (e) => {
      e.preventDefault();
      if (!isValidIin(iinInput.value)) { setIinError(IIN_ERROR); return; }
      iinForm.dispatchEvent(new CustomEvent("auth:register", { detail: { iin: iinInput.value } }));
    });

    const completeLink = complete.querySelector("[data-complete-link]");
    const completeSpinner = complete.querySelector("[data-complete-spinner]");

    const showComplete = (opts = {}) => {
      showScreen(complete);
      if (opts.href) completeLink.href = opts.href;
      completeLink.hidden = Boolean(opts.redirecting);
      completeSpinner.hidden = !opts.redirecting;
      complete.classList.toggle("is-redirecting", Boolean(opts.redirecting));
    };

    completeLink.addEventListener("click", (e) => {
      e.preventDefault();
      const href = completeLink.getAttribute("href");
      showComplete({ redirecting: true });
      if (href && href !== "#") setTimeout(() => { location.href = href; }, 600);
    });

    window.flexAuth = {
      enableEmail,
      setLoading,
      showStart,
      showError: () => start.setAlert(true),
      showCode,
      setCodeState,
      showContact,
      setContactError: (name) => (name === "send" ? contact.setAlert(true) : contact.setError(name)),
      showRegistration,
      setIinError,
      showLoginProgress,
      showComplete,
    };

    const state = new URLSearchParams(location.search).get("state");
    if (!state) return;
    const [screen, channel = "phone", variant = ""] = state.split("-");
    const SAMPLE = {
      phone: { ok: "+7 (775) 715-45-90", bad: "+7 (407) 123-45-0" },
      email: { ok: "example@mail.com", bad: "example@mail.co" },
    };
    if (channel === "email" || screen === "contact") enableEmail();
    if (screen === "start") {
      start.setChannel(channel);
      const f = start.current();
      if (variant === "filled") f.fill(SAMPLE[channel].ok);
      if (variant === "format") { f.fill(SAMPLE[channel].bad); start.setError("format"); }
      if (variant === "send") { f.fill(SAMPLE[channel].ok); start.setAlert(true); }
    }
    if (screen === "contact") {
      showContact(channel);
      const f = contact.current();
      if (variant === "filled") f.fill(SAMPLE[channel].ok);
    }
    if (screen === "code") {
      showCode({ channel, value: SAMPLE[channel].ok, purpose: "login" });
      if (variant === "typing") fillFrom(0, "5");
      else if (variant === "filled") fillFrom(0, "530156");
      else if (variant === "loading") { fillFrom(0, "530156"); setLoading(true); }
      else if (variant === "wrong") { fillFrom(0, "528419"); setCodeState("wrong"); }
      else if (variant === "expired") setCodeState("expired");
      else if (variant === "server") { fillFrom(0, "853194"); setCodeState("server"); }
    }
    if (screen === "login") showLoginProgress();
    if (screen === "iin") {
      showRegistration();
      const fill = (v) => { iinInput.value = v; iinInput.dispatchEvent(new Event("input")); };
      if (channel === "typing") fill("040823");
      if (channel === "error") { fill("040823650651"); setIinError(IIN_ERROR); iinInput.blur(); }
      if (channel === "filled") { fill("040823650651"); iinInput.blur(); }
    }
    if (screen === "complete") showComplete({ redirecting: channel === "redirect" });
  };

  const initFaq = () => {
    document.querySelectorAll("[data-faq]").forEach((list) => {
      list.addEventListener("click", (e) => {
        const toggle = e.target.closest(".faq__toggle");
        if (!toggle) return;
        const item = toggle.closest(".faq__item");
        const open = !item.classList.contains("is-open");
        item.classList.toggle("is-open", open);
        toggle.setAttribute("aria-expanded", String(open));
      });
    });
  };

  const initSelect = (root, onChange) => {
    const trigger = root.querySelector("[data-select-trigger]");
    const menu = root.querySelector("[data-select-menu]");
    const value = root.querySelector("[data-select-value]");
    const options = [...menu.querySelectorAll(".select__option")];

    const setOpen = (open) => {
      menu.hidden = !open;
      trigger.setAttribute("aria-expanded", String(open));
    };

    trigger.addEventListener("click", () => setOpen(menu.hidden));
    menu.querySelectorAll("[data-select-close]").forEach((b) => b.addEventListener("click", () => { setOpen(false); trigger.focus(); }));

    options.forEach((option) => {
      option.addEventListener("click", () => {
        options.forEach((o) => {
          const on = o === option;
          o.classList.toggle("is-selected", on);
          o.setAttribute("aria-selected", String(on));
        });
        value.textContent = option.textContent;
        setOpen(false);
        trigger.focus();
        if (onChange) onChange(option.textContent, option);
      });
    });

    document.addEventListener("click", (e) => {
      if (!root.contains(e.target)) setOpen(false);
    });

    root.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && !menu.hidden) { setOpen(false); trigger.focus(); }
    });
  };

  const initProfile = () => {
    const modal = document.querySelector("[data-email-modal]");
    const emailField = document.querySelector("[data-email]");
    const openBtn = document.querySelector("[data-email-edit]");
    if (!modal || !emailField || !openBtn) return;

    const steps = [...modal.querySelectorAll("[data-email-step]")];
    const current = modal.querySelector("[data-email-current]");
    const newInput = modal.querySelector("[data-email-new]");
    const newField = newInput.closest(".field");
    const error = modal.querySelector("[data-email-error]");
    const digits = [...modal.querySelectorAll(".otp__digit")];
    const confirm = modal.querySelector("[data-email-confirm]");
    const timerText = modal.querySelector("[data-email-timer]");
    const resend = modal.querySelector("[data-email-resend]");
    const saved = modal.querySelector("[data-email-saved]");

    const RESEND_SECONDS = 60;
    let timerId = 0;

    const isEmail = (v) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);

    const showStep = (name) => {
      steps.forEach((s) => { s.hidden = s.dataset.emailStep !== name; });
      const target = steps.find((s) => s.dataset.emailStep === name);
      const focusable = target.querySelector("input:not([readonly]), button[type=submit], button:not([data-modal-close])");
      if (focusable) focusable.focus();
    };

    const setError = (on) => {
      newField.classList.toggle("is-error", on);
      error.hidden = !on;
      newInput.setAttribute("aria-invalid", String(on));
    };

    const pad = (n) => String(n).padStart(2, "0");

    const startTimer = () => {
      clearInterval(timerId);
      let left = RESEND_SECONDS;
      const render = () => { const time = pad(Math.floor(left / 60)) + ":" + pad(left % 60); timerText.textContent = KZ ? time + " кейін қайта жіберу" : "Отправить повторно через " + time; };
      timerText.hidden = false;
      resend.hidden = true;
      render();
      timerId = setInterval(() => {
        left -= 1;
        if (left > 0) { render(); return; }
        clearInterval(timerId);
        timerText.hidden = true;
        resend.hidden = false;
      }, 1000);
    };

    const codeValue = () => digits.map((d) => d.value).join("");

    const fillFrom = (start, text) => {
      let i = start;
      text.replace(/\D/g, "").split("").forEach((ch) => { if (i < digits.length) digits[i++].value = ch; });
      digits[Math.min(i, digits.length - 1)].focus();
      confirm.disabled = codeValue().length !== digits.length;
    };

    digits.forEach((el, i) => {
      el.addEventListener("input", () => { const v = el.value; el.value = ""; fillFrom(i, v); });
      el.addEventListener("keydown", (e) => {
        if (e.key === "Backspace" && !el.value && i > 0) {
          digits[i - 1].value = "";
          digits[i - 1].focus();
          confirm.disabled = true;
          e.preventDefault();
        }
      });
      el.addEventListener("paste", (e) => { e.preventDefault(); fillFrom(i, e.clipboardData.getData("text")); });
      el.addEventListener("focus", () => el.select());
    });

    const open = () => {
      current.value = emailField.value;
      newInput.value = "";
      setError(false);
      digits.forEach((d) => { d.value = ""; });
      confirm.disabled = true;
      modal.showModal();
      showStep("edit");
    };

    const close = () => {
      clearInterval(timerId);
      modal.close();
    };

    openBtn.addEventListener("click", open);
    modal.querySelectorAll("[data-modal-close]").forEach((b) => b.addEventListener("click", close));
    modal.addEventListener("close", () => clearInterval(timerId));
    modal.addEventListener("click", (e) => { if (e.target === modal) close(); });

    newInput.addEventListener("input", () => setError(false));

    modal.querySelector('[data-email-step="edit"]').addEventListener("submit", (e) => {
      e.preventDefault();
      const v = newInput.value.trim();
      if (!isEmail(v) || v === current.value) { setError(true); newInput.focus(); return; }
      const sent = modal.querySelector("[data-email-sent]");
      if (sent) sent.textContent = v;
      newInput.value = v;
      modal.dispatchEvent(new CustomEvent("profile:email-request", { detail: { email: v } }));
      digits.forEach((d) => { d.value = ""; });
      confirm.disabled = true;
      showStep("code");
      startTimer();
    });

    modal.querySelector("[data-email-back]").addEventListener("click", () => {
      clearInterval(timerId);
      showStep("edit");
    });

    resend.addEventListener("click", () => {
      modal.dispatchEvent(new CustomEvent("profile:email-request", { detail: { email: newInput.value } }));
      startTimer();
      digits[0].focus();
    });

    modal.querySelector('[data-email-step="code"]').addEventListener("submit", (e) => {
      e.preventDefault();
      if (codeValue().length !== digits.length) return;
      clearInterval(timerId);
      modal.dispatchEvent(new CustomEvent("profile:email-confirm", { detail: { email: newInput.value, code: codeValue() } }));
      emailField.value = newInput.value;
      saved.textContent = newInput.value;
      showStep("done");
    });
  };

  const FAV_KEY = "flex_favorites";

  const readFavs = () => {
    try { return JSON.parse(localStorage.getItem(FAV_KEY)) || []; } catch (e) { return []; }
  };

  const writeFavs = (list) => {
    try { localStorage.setItem(FAV_KEY, JSON.stringify(list)); } catch (e) {}
  };

  const FAV_SYNCED = "flex_favorites_synced";

  const favApi = (method, body) => fetch("/api/local/favorites", {
    method,
    headers: { "Content-Type": "application/json" },
    credentials: "same-origin",
    body: body && JSON.stringify(body),
  });

  const syncFavs = (onChange) => {
    favApi("GET")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!d || !Array.isArray(d.items)) return;
        const server = d.items;
        const local = readFavs();
        let synced = false;
        try { synced = localStorage.getItem(FAV_SYNCED) === "1"; } catch (e) {}
        if (!synced) {
          try { localStorage.setItem(FAV_SYNCED, "1"); } catch (e) {}
          const have = new Set(server.map((f) => f.id));
          const extra = local.filter((f) => !have.has(f.id));
          extra.forEach((f) => favApi("POST", f).catch(() => {}));
          if (extra.length) server.push(...extra);
        }
        const key = (list) => list.map((f) => f.id).sort().join("\n");
        if (key(server) === key(local)) return;
        writeFavs(server);
        if (document.querySelector("[data-fav-list]")) location.reload();
        else onChange(new Set(server.map((f) => f.id)));
      })
      .catch(() => {});
  };

  const favId = (card) => card.querySelector(".product-card__title a")?.getAttribute("href") || card.dataset.name;

  const favSnapshot = (card) => {
    const el = card.cloneNode(true);
    el.classList.add("swiper-slide");
    el.removeAttribute("style");
    [".product-card__img", ".product-card__dot"].forEach((sel) => {
      el.querySelectorAll(sel).forEach((x, i) => x.classList.toggle("is-active", i === 0));
    });
    return el.outerHTML;
  };

  const initFavList = () => {
    const wrap = document.querySelector("[data-fav-list] .swiper-wrapper");
    if (!wrap) return;
    const favs = readFavs();
    const base = /\/kz\//.test(location.pathname) ? "../" : "";
    wrap.innerHTML = favs.map((f) => f.html.replace(/(src|href)="(?:\.\.\/)*(assets\/)/g, `$1="${base}$2`)).join("");
    document.querySelector("[data-fav-empty]").hidden = favs.length > 0;
  };

  const initProductCards = () => {
    document.querySelectorAll("[data-product]").forEach((card) => {
      const imgs = [...card.querySelectorAll(".product-card__img")];
      const dots = [...card.querySelectorAll(".product-card__dot")];
      if (imgs.length < 2) return;

      let current = 0;
      let timer = 0;

      const show = (index) => {
        current = index;
        imgs.forEach((img, i) => img.classList.toggle("is-active", i === index));
        dots.forEach((dot, i) => dot.classList.toggle("is-active", i === index));
      };

      const stop = () => { clearInterval(timer); timer = 0; };

      card.addEventListener("mouseenter", () => {
        stop();
        show(1);
        timer = setInterval(() => show((current + 1) % imgs.length), 1200);
      });

      card.addEventListener("mouseleave", () => {
        stop();
        show(0);
      });

      dots.forEach((dot, i) => dot.addEventListener("click", () => { stop(); show(i); }));

      const gallery = card.querySelector(".product-card__gallery");
      if (!gallery) return;
      let sx = 0;
      let sy = 0;
      let inside = false;
      let swiped = false;
      card.addEventListener("touchstart", (e) => {
        const t = e.touches[0];
        const r = gallery.getBoundingClientRect();
        inside = t.clientX >= r.left && t.clientX <= r.right && t.clientY >= r.top && t.clientY <= r.bottom;
        sx = t.clientX;
        sy = t.clientY;
        swiped = false;
      }, { passive: true });
      card.addEventListener("touchend", (e) => {
        if (!inside) return;
        const dx = e.changedTouches[0].clientX - sx;
        const dy = e.changedTouches[0].clientY - sy;
        if (Math.abs(dx) < 30 || Math.abs(dx) < Math.abs(dy)) return;
        swiped = true;
        stop();
        show((current + (dx < 0 ? 1 : imgs.length - 1)) % imgs.length);
      }, { passive: true });
      card.addEventListener("click", (e) => {
        if (!swiped) return;
        e.preventDefault();
        e.stopPropagation();
        swiped = false;
      }, true);
    });

    const setFav = (btn, on) => {
      btn.classList.toggle("is-active", on);
      btn.setAttribute("aria-pressed", String(on));
      btn.setAttribute("aria-label", KZ ? (on ? "Таңдаулылардан алып тастау" : "Таңдаулыларға қосу") : (on ? "Убрать из избранного" : "Добавить в избранное"));
    };

    const removeFavCard = (card, list, left) => {
      card.style.pointerEvents = "none";
      card.style.transition = "opacity 0.3s ease, transform 0.3s ease";
      card.style.opacity = "0";
      card.style.transform = "scale(0.95)";
      setTimeout(() => {
        const rest = [...list.querySelectorAll("[data-product]")].filter((c) => c !== card);
        const before = rest.map((c) => c.getBoundingClientRect());
        card.remove();
        list.swiper?.update();
        rest.forEach((c, i) => {
          const now = c.getBoundingClientRect();
          const dx = before[i].left - now.left;
          const dy = before[i].top - now.top;
          if (dx || dy) c.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: "none" }], { duration: 450, easing: "cubic-bezier(0.22, 1, 0.36, 1)" });
        });
        document.querySelector("[data-fav-empty]").hidden = left > 0;
      }, 300);
    };

    const saved = new Set(readFavs().map((f) => f.id));

    document.querySelectorAll("[data-fav]").forEach((btn) => {
      const card = btn.closest("[data-product]");
      const id = favId(card);
      setFav(btn, saved.has(id));

      btn.addEventListener("click", () => {
        const on = !btn.classList.contains("is-active");
        setFav(btn, on);
        const favs = readFavs().filter((f) => f.id !== id);
        if (on) favs.push({ id, html: favSnapshot(card) });
        writeFavs(favs);
        favApi(on ? "POST" : "DELETE", on ? favs[favs.length - 1] : { id }).catch(() => {});

        const list = card.closest("[data-fav-list]");
        if (list && !on) removeFavCard(card, list, favs.length);
      });
    });

    syncFavs((ids) => {
      document.querySelectorAll("[data-fav]").forEach((btn) => setFav(btn, ids.has(favId(btn.closest("[data-product]")))));
    });
  };

  const initProductSwipers = () => {
    if (!window.Swiper) return;
    document.querySelectorAll("[data-products-swiper]").forEach((el) => {
      const arrow = (dir, d) => {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "stick-gallery__arrow stick-gallery__arrow--" + dir;
        btn.setAttribute("aria-label", KZ ? (dir === "prev" ? "Артқа" : "Алға") : (dir === "prev" ? "Назад" : "Вперёд"));
        btn.innerHTML = `<svg viewBox="0 0 20 20" aria-hidden="true"><path d="${d}" /></svg>`;
        (el.closest(".account-card--fav") || el).append(btn);
        return btn;
      };
      const sw = new Swiper(el, {
        navigation: { prevEl: arrow("prev", "M12.5 15L7.5 10L12.5 5"), nextEl: arrow("next", "M7.5 15L12.5 10L7.5 5") },
        slidesPerView: "auto",
        spaceBetween: 24 * (window.innerWidth / 1440),
        grabCursor: true,
        on: {
          resize(swiper) {
            swiper.params.spaceBetween = 24 * (window.innerWidth / 1440);
            swiper.update();
          },
        },
      });
      if (!el.hasAttribute("data-fav-list")) return;
      const mq = window.matchMedia("(max-width: 767px)");
      const apply = () => {
        if (mq.matches) {
          sw.disable();
          sw.setTranslate(0);
        } else {
          sw.enable();
          sw.update();
        }
      };
      mq.addEventListener("change", apply);
      apply();
    });
  };

  const initTabs = () => {
    document.querySelectorAll("[data-tabs]").forEach((list) => {
      const tabs = [...list.querySelectorAll('[role="tab"]')];

      const select = (tab) => {
        tabs.forEach((t) => {
          const on = t === tab;
          t.classList.toggle("is-active", on);
          t.setAttribute("aria-selected", String(on));
          t.tabIndex = on ? 0 : -1;
          const panel = document.getElementById(t.getAttribute("aria-controls"));
          if (panel) panel.hidden = !on;
        });
      };

      tabs.forEach((tab, i) => {
        tab.addEventListener("click", () => select(tab));
        tab.addEventListener("keydown", (e) => {
          const step = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
          if (!step) return;
          e.preventDefault();
          const next = tabs[(i + step + tabs.length) % tabs.length];
          select(next);
          next.focus();
        });
      });
    });
  };

  const initShades = () => {
    const el = document.querySelector("[data-shades]");
    if (!el) return;
    if (!("IntersectionObserver" in window)) { el.classList.add("is-active"); return; }
    const io = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        el.classList.add("is-active");
        io.disconnect();
      });
    }, { threshold: 0.35 });
    io.observe(el);
  };

  const initHeaderMenus = () => {
    const menus = [...document.querySelectorAll("[data-menu]")];
    if (!menus.length) return;
    const canHover = window.matchMedia("(hover: hover)").matches;

    const setOpen = (menu, open) => {
      const trigger = menu.querySelector("[data-menu-trigger]");
      const list = menu.querySelector("[data-menu-list]");
      clearTimeout(menu.closeTimer);
      list.hidden = !open;
      trigger.setAttribute("aria-expanded", String(open));
    };

    menus.forEach((menu) => {
      const trigger = menu.querySelector("[data-menu-trigger]");

      trigger.addEventListener("click", () => {
        const open = trigger.getAttribute("aria-expanded") !== "true";
        menus.forEach((m) => { if (m !== menu) setOpen(m, false); });
        setOpen(menu, open);
      });

      if (canHover) {
        menu.addEventListener("mouseenter", () => setOpen(menu, true));
        menu.addEventListener("mouseleave", () => {
          menu.closeTimer = setTimeout(() => setOpen(menu, false), 150);
        });
      }

      menu.addEventListener("keydown", (e) => {
        if (e.key !== "Escape") return;
        setOpen(menu, false);
        trigger.focus();
      });

      menu.addEventListener("focusout", (e) => {
        if (!menu.contains(e.relatedTarget)) setOpen(menu, false);
      });
    });

    document.addEventListener("click", (e) => {
      menus.forEach((m) => { if (!m.contains(e.target)) setOpen(m, false); });
    });
  };

  const initStick = () => {
    const root = document.querySelector("[data-stick]");
    const dataEl = document.getElementById("stick-data");
    if (!root || !dataEl) return;

    const flavours = JSON.parse(dataEl.textContent);
    const swatches = [...root.querySelectorAll("[data-flavour]")];
    const text = root.querySelector("[data-stick-text]");
    const metrics = [...root.querySelectorAll("[data-metric]")];
    const labels = KZ ? ["Қанықтық", "Ментол"] : ["Насыщенность", "Ментол"];
    const capsuleRow = root.querySelector("[data-capsule-row]");
    const capsuleImg = root.querySelector("[data-capsule-img]");

    const heading = root.querySelector("[data-stick-heading]");
    const param = root.dataset.param || "flavour";
    const titleTpl = root.dataset.title || "{name}";

    const apply = (key, push) => {
      const f = flavours[key];
      if (!f) return;
      root.querySelectorAll("[data-stick-name]").forEach((el) => { el.textContent = f.name; });
      if (text && f.text) text.textContent = f.text;
      if (heading && f.heading) heading.textContent = f.heading;
      if (f.metrics) {
        metrics.forEach((m, i) => {
          [...m.children].forEach((dot, k) => dot.classList.toggle("is-on", k < f.metrics[i]));
          m.setAttribute("aria-label", labels[i] + ": " + (KZ ? "5-тен " + f.metrics[i] : f.metrics[i] + " из 5"));
        });
      }
      if (capsuleRow) {
        capsuleRow.style.visibility = f.capsule ? "" : "hidden";
        if (f.capsule && capsuleImg) capsuleImg.src = f.capsule;
      }
      swatches.forEach((s) => {
        const on = s.dataset.flavour === key;
        s.classList.toggle("is-active", on);
        s.setAttribute("aria-checked", String(on));
      });
      document.title = titleTpl.replace("{name}", f.name);
      if (push) history.replaceState(null, "", "?" + param + "=" + key);
    };

    const makeSlides = (key) => {
      const f = flavours[key];
      if (!f || !Array.isArray(f.images)) return [];
      return f.images.map((src, index) => {
        const slide = document.createElement("div");
        slide.className = "swiper-slide stick-gallery__slide stick-gallery__slide--pack" + (document.querySelector(".set-page") ? " set-gallery__slide" : "");
        if (f.glow) {
          slide.style.setProperty("--glow-from", f.glow[0]);
          slide.style.setProperty("--glow-to", f.glow[1]);
        }

        const img = document.createElement("img");
        img.src = src;
        img.alt = f.name;
        img.width = param === "color" ? 600 : 640;
        img.height = param === "color" ? 798 : 520;
        if (index > 0) img.loading = "lazy";
        slide.appendChild(img);
        return slide;
      });
    };

    const initial = new URLSearchParams(location.search).get(param);
    const fallback = swatches.find((s) => s.classList.contains("is-active"))?.dataset.flavour;
    const initialKey = initial && flavours[initial] ? initial : fallback;
    if (initialKey) apply(initialKey, false);

    const el = root.querySelector("[data-stick-gallery]");
    const dotsBox = root.querySelector("[data-stick-dots]");
    let gallery = null;
    if (!el || !window.Swiper) return;

    gallery = new Swiper(el, {
      rewind: true,
      speed: 500,
      grabCursor: true,
      navigation: {
        prevEl: root.querySelector("[data-stick-prev]"),
        nextEl: root.querySelector("[data-stick-next]"),
      },
      pagination: {
        el: dotsBox,
        clickable: true,
        bulletClass: "stick-gallery__dot",
        bulletActiveClass: "is-active",
        bulletElement: "button",
      },
    });

    el.addEventListener("click", (e) => {
      if (!window.Fancybox || !gallery.allowClick || !e.target.closest(".stick-gallery__slide img")) return;
      const imgs = [...el.querySelectorAll(".stick-gallery__slide img")];
      Fancybox.show(imgs.map((img) => ({ src: img.currentSrc || img.src, type: "image", caption: img.alt })), { startIndex: gallery.activeIndex });
    });

    const loaded = {};
    const preload = (key) => {
      const f = flavours[key];
      if (!f || !Array.isArray(f.images)) return Promise.resolve();
      if (!loaded[key]) {
        loaded[key] = Promise.all(f.images.map((src) => {
          const im = new Image();
          im.src = src;
          return im.decode().catch(() => {});
        }));
      }
      return loaded[key];
    };

    let renderId = 0;
    const renderGallery = (key) => {
      const id = ++renderId;
      return preload(key).then(() => {
        if (id !== renderId) return;
        const slides = makeSlides(key);
        if (!slides.length) return;
        slides.forEach((sl) => sl.querySelector("img")?.removeAttribute("loading"));
        gallery.removeAllSlides();
        gallery.appendSlide(slides);
        gallery.update();
        gallery.slideTo(0, 0);
      });
    };

    if (initialKey) renderGallery(initialKey);

    swatches.forEach((s) => {
      s.addEventListener("click", () => {
        const key = s.dataset.flavour;
        apply(key, true);
        renderGallery(key);
      });
      s.addEventListener("pointerenter", () => preload(s.dataset.flavour), { passive: true });
    });

    const warm = () => Object.keys(flavours).reduce((p, k) => p.then(() => preload(k)), Promise.resolve());
    if (document.readyState === "complete") setTimeout(warm, 800);
    else window.addEventListener("load", () => setTimeout(warm, 800), { once: true });
  };

  const initNews = () => {
    const root = document.querySelector("[data-news-page]");
    if (!root) return;
    const cards = [...root.querySelectorAll("[data-news]")];
    const tabs = [...root.querySelectorAll("[data-news-tabs] [data-filter]")];
    const more = root.querySelector("[data-news-more]");
    const empty = root.querySelector("[data-news-empty]");
    const PAGE = 6;
    let filter = "all";
    let limit = PAGE;

    const render = () => {
      const matching = cards.filter((c) => filter === "all" || c.dataset.category === filter);
      cards.forEach((c) => { c.hidden = true; });
      matching.forEach((c, i) => { c.hidden = i >= limit; });
      empty.hidden = matching.length > 0;
    };

    tabs.forEach((tab) => tab.addEventListener("click", () => {
      filter = tab.dataset.filter;
      limit = PAGE;
      tabs.forEach((t) => {
        t.classList.toggle("is-active", t === tab);
        t.setAttribute("aria-selected", String(t === tab));
      });
      render();
    }));

    more.addEventListener("click", () => {
      limit += PAGE;
      render();
    });

    render();
  };

  const initNewsGallery = () => {
    const el = document.querySelector("[data-news-gallery]");
    if (!el || !window.Swiper) return;
    const box = el.parentElement;
    new Swiper(el, {
      rewind: true,
      speed: 500,
      grabCursor: true,
      navigation: { prevEl: box.querySelector("[data-news-prev]"), nextEl: box.querySelector("[data-news-next]") },
      pagination: {
        el: box.querySelector("[data-news-dots]"),
        clickable: true,
        bulletClass: "stick-gallery__dot",
        bulletActiveClass: "is-active",
        bulletElement: "button",
      },
    });
  };

  const initLoopSliders = () => {
    if (!window.Swiper) return;
    document.querySelectorAll("[data-loop]").forEach((track) => {
      const slides = [...track.children];
      const wrap = document.createElement("div");
      wrap.className = "swiper-wrapper";
      slides.forEach((s) => { s.classList.add("swiper-slide"); wrap.append(s); });
      track.append(wrap);
      track.classList.add("swiper");
      const gap = () => parseFloat(getComputedStyle(track).columnGap) || 0;
      const per = () => (window.matchMedia("(max-width: 767px)").matches ? 2 : 4);
      const box = track.closest("section") || track.parentElement;
      const sw = new Swiper(track, {
        loop: true, speed: 500, grabCursor: true, slidesPerView: per(), spaceBetween: gap(),
        navigation: { prevEl: box.querySelector("[data-loop-prev]"), nextEl: box.querySelector("[data-loop-next]") },
      });
      window.addEventListener("resize", () => {
        sw.params.slidesPerView = per();
        sw.params.spaceBetween = gap();
        sw.update();
      });
    });
  };

  const initHeroSound = () => {
    const video = document.querySelector(".home-hero__video");
    const button = document.querySelector(".home-hero__sound");
    if (!video || !button) return;
    const sync = () => {
      const muted = video.muted || video.volume === 0;
      const label = muted ? button.dataset.unmute : button.dataset.mute;
      button.classList.toggle("is-muted", muted);
      button.setAttribute("aria-label", label);
      button.title = label;
      button.hidden = video.readyState < 1 || Boolean(video.error);
    };
    button.addEventListener("click", () => {
      const enable = video.muted || video.volume === 0;
      if (enable && video.volume === 0) video.volume = 1;
      video.muted = !enable;
      if (enable && video.paused) video.play().catch(() => { if (video.paused) video.muted = true; });
      sync();
    });
    ["loadedmetadata", "volumechange", "emptied", "error"].forEach((e) => video.addEventListener(e, sync));
    sync();
  };

  const initCookieConsent = () => {
    const KEY = "flex_consent";
    const read = () => {
      const m = document.cookie.match(/(?:^|; )flex_consent=([^;]*)/);
      try { return m ? JSON.parse(decodeURIComponent(m[1])) : null; } catch (e) { return null; }
    };
    const save = (prefs, analytics) => {
      const v = { necessary: true, prefs, analytics, ts: Date.now() };
      document.cookie = `${KEY}=${encodeURIComponent(JSON.stringify(v))}; path=/; max-age=31536000; SameSite=Lax${location.protocol === "https:" ? "; Secure" : ""}`;
      window.flexConsent = v;
      try {
        const from = prefs ? sessionStorage : localStorage;
        const to = prefs ? localStorage : sessionStorage;
        const a = from.getItem("flex_address");
        if (a !== null) { to.setItem("flex_address", a); from.removeItem("flex_address"); }
      } catch (e) {}
      document.dispatchEvent(new CustomEvent("flex:consent", { detail: v }));
    };
    window.flexConsent = read();
    const T = KZ ? {
      title: "Біз cookie файлдарын пайдаланамыз",
      text: "Олар сайттың жұмысына, оны ыңғайлы етуге және пайдалануды талдауға көмектеседі. Cookie файлдарын баптауға немесе барлығын қабылдауға болады.",
      setup: "Баптау", all: "Барлығын қолдану", always: "Әрдайым қосулы",
      items: [
        ["necessary", "Міндетті", "Сайттың негізгі жұмысы: аккаунтқа кіру, тауарларды себетте сақтау, формаларды спамнан қорғау және cookie баптауларыңыздың өзі."],
        ["prefs", "Баптаулар", "Ыңғайлылық пен сыртқы түр: таңдалған тілді, қаланы және сессияны есте сақтайды."],
        ["analytics", "Аналитика", "Сайтта болу уақыты, басулар, вебвизор."],
      ],
    } : {
      title: "Мы используем файлы cookie",
      text: "Они помогают сайту работать, делать его удобнее и анализировать использование. Вы можете настроить cookies или принять все.",
      setup: "Настроить", all: "Применить все", always: "Всегда включены",
      items: [
        ["necessary", "Строго необходимые", "Базовая работа сайта: вход в аккаунт, сохранение товаров в корзине, защита форм от спама и сам выбор ваших настроек куки."],
        ["prefs", "Настройки", "Удобство и внешний вид: запоминают выбранный язык, город и сессию."],
        ["analytics", "Аналитика", "Время нахождения на сайте, клики, вебвизор."],
      ],
    };
    const check = '<span class="cookie__check" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="m7 12.5 3.2 3.2L17 9" /></svg></span>';
    const box = document.createElement("section");
    box.className = "cookie is-out";
    box.hidden = true;
    box.setAttribute("aria-label", T.title);
    box.innerHTML = `<div class="cookie__card cookie__bar"><div class="cookie__intro"><h2 class="cookie__title">${T.title}</h2><p class="cookie__text">${T.text}</p></div><div class="cookie__actions"><button class="cookie__btn cookie__btn--ghost" type="button" data-cookie-setup aria-expanded="false">${T.setup}</button><button class="cookie__btn cookie__btn--solid" type="button" data-cookie-all>${T.all}</button></div></div><div class="cookie__panel"><div class="cookie__list">${T.items.map(([k, h, d]) => k === "necessary"
      ? `<div class="cookie__card cookie__item cookie__item--fixed is-on">${check}<div class="cookie__body"><h3 class="cookie__title">${h}</h3><p class="cookie__text">${d}</p></div><span class="cookie__badge">${T.always}</span></div>`
      : `<div class="cookie__card cookie__item" data-cookie-item="${k}">${check}<div class="cookie__body"><h3 class="cookie__title" id="cookie-${k}">${h}</h3><p class="cookie__text">${d}</p></div><button class="cookie__switch" type="button" role="switch" aria-checked="false" aria-labelledby="cookie-${k}"></button></div>`).join("")}</div></div>`;
    document.body.append(box);
    const setupBtn = box.querySelector("[data-cookie-setup]");
    const panel = box.querySelector(".cookie__panel");
    panel.inert = true;
    const items = [...box.querySelectorAll("[data-cookie-item]")];
    const setItem = (it, on) => {
      it.classList.toggle("is-on", on);
      it.querySelector(".cookie__switch").setAttribute("aria-checked", String(on));
    };
    const cur = window.flexConsent;
    items.forEach((it) => {
      setItem(it, cur ? Boolean(cur[it.dataset.cookieItem]) : true);
      it.addEventListener("click", () => setItem(it, !it.classList.contains("is-on")));
    });
    const close = () => {
      box.classList.add("is-out");
      setTimeout(() => { box.hidden = true; box.classList.remove("is-open"); panel.inert = true; setupBtn.setAttribute("aria-expanded", "false"); }, 400);
    };
    const open = () => {
      box.hidden = false;
      requestAnimationFrame(() => requestAnimationFrame(() => box.classList.remove("is-out")));
    };
    const on = (k) => items.find((it) => it.dataset.cookieItem === k).classList.contains("is-on");
    setupBtn.addEventListener("click", () => {
      const opened = box.classList.toggle("is-open");
      panel.inert = !opened;
      setupBtn.setAttribute("aria-expanded", String(opened));
    });
    box.querySelector("[data-cookie-all]").addEventListener("click", () => {
      if (!box.classList.contains("is-open")) items.forEach((it) => setItem(it, true));
      save(on("prefs"), on("analytics"));
      close();
    });
    document.addEventListener("click", (e) => {
      const t = e.target.closest("[data-cookie-open]");
      if (!t) return;
      e.preventDefault();
      open();
    });
    if (!cur) setTimeout(open, 800);
  };

  const initMoreList = () => {
    document.querySelectorAll("[data-more-list]").forEach((list) => {
      const btn = list.parentElement.querySelector("[data-more-btn]");
      const items = [...list.children];
      const step = Number(list.dataset.moreStep) || 4;
      let limit = step;
      const render = () => {
        items.forEach((el, i) => { el.hidden = i >= limit; });
        if (btn) btn.parentElement.hidden = items.length <= limit;
      };
      if (btn) btn.addEventListener("click", () => { limit += step; render(); });
      render();
    });
  };

  const initCatalog = () => {
    const root = document.querySelector("[data-catalog]");
    if (!root) return;

    const grid = root.querySelector("[data-catalog-grid]");
    const cards = [...grid.querySelectorAll("[data-category]")];
    const tabs = [...root.querySelectorAll("[data-filter]")];
    const more = root.querySelector("[data-catalog-more]");
    const empty = root.querySelector("[data-catalog-empty]");
    const promoCard = root.querySelector("[data-catalog-promo]");
    const PAGE = 8;
    let filter = root.dataset.catalogCategory || "all";
    let limit = PAGE;

    const render = () => {
      const matching = [...grid.querySelectorAll("[data-category]")]
        .filter((c) => (filter === "all" || c.dataset.category === filter) && matchesFilters(c, applied));
      cards.forEach((c) => { c.hidden = true; });
      matching.forEach((c, i) => { c.hidden = i >= limit; });
      more.hidden = matching.length <= limit;
      empty.hidden = matching.length > 0;
      if (promoCard) {
        const plain = filter === "all" && !applied.notes.length && !applied.menthol && !applied.capsule;
        promoCard.hidden = !plain;
      }
    };

    const filterRoot = root.querySelector("[data-filter-root]");
    const filterPanel = root.querySelector("[data-filter-panel]");
    const filterTrigger = root.querySelector("[data-filter-trigger]");
    const filterBadge = root.querySelector("[data-filter-badge]");
    const filterApply = root.querySelector("[data-filter-apply]");

    const readFilters = () => {
      if (!filterPanel) return { notes: [], menthol: null, capsule: null };
      const data = new FormData(filterPanel);
      return { notes: data.getAll("notes"), menthol: data.get("menthol"), capsule: data.get("capsule") };
    };

    const matchesFilters = (card, f) => {
      if (!f.notes.length && !f.menthol && !f.capsule) return true;
      if (!("menthol" in card.dataset)) return false;
      if (f.notes.length && !f.notes.some((n) => card.dataset.notes.split(" ").includes(n))) return false;
      if (f.menthol && card.dataset.menthol !== f.menthol) return false;
      if (f.capsule && card.dataset.capsule !== f.capsule) return false;
      return true;
    };

    let applied = readFilters();

    const countFor = (f) => cards.filter((c) => (filter === "all" || c.dataset.category === filter) && matchesFilters(c, f)).length;

    const plural = (n) => {
      const m10 = n % 10;
      const m100 = n % 100;
      if (m10 === 1 && m100 !== 11) return "товар";
      if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return "товара";
      return "товаров";
    };

    if (filterPanel) {
      const filterCount = root.querySelector("[data-filter-count]");
      const filterBackdrop = root.querySelector("[data-filter-backdrop]");

      const updatePreview = () => {
        const f = readFilters();
        const n = countFor(f);
        filterApply.textContent = KZ ? n + " тауарды көрсету" : "Показать " + n + " " + plural(n);
        const selected = f.notes.length + (f.menthol ? 1 : 0) + (f.capsule ? 1 : 0);
        filterCount.textContent = selected;
        filterCount.hidden = selected === 0;
      };

      const updateBadge = () => {
        const n = applied.notes.length + (applied.menthol ? 1 : 0) + (applied.capsule ? 1 : 0);
        filterBadge.textContent = n;
        filterBadge.hidden = n === 0;
      };

      const isSheet = () => window.matchMedia("(max-width: 767px)").matches;

      const setFilterOpen = (open) => {
        filterPanel.hidden = !open;
        filterBackdrop.hidden = !(open && isSheet());
        document.documentElement.style.overflow = open && isSheet() ? "hidden" : "";
        filterTrigger.setAttribute("aria-expanded", String(open));
        if (open) updatePreview();
      };

      filterBackdrop.addEventListener("click", () => setFilterOpen(false));

      filterTrigger.addEventListener("click", () => setFilterOpen(filterPanel.hidden));
      filterPanel.querySelectorAll('input[type="radio"]').forEach((radio) => {
        const label = radio.closest("label");
        label.addEventListener("pointerdown", () => { radio.dataset.wasChecked = radio.checked ? "1" : ""; });
        radio.addEventListener("click", () => {
          if (radio.dataset.wasChecked !== "1") return;
          radio.checked = false;
          radio.dataset.wasChecked = "";
          updatePreview();
        });
      });

      filterPanel.addEventListener("change", updatePreview);
      filterPanel.addEventListener("reset", () => setTimeout(updatePreview));

      filterPanel.addEventListener("submit", (e) => {
        e.preventDefault();
        applied = readFilters();
        limit = PAGE;
        updateBadge();
        render();
        setFilterOpen(false);
        filterTrigger.focus();
      });

      document.addEventListener("click", (e) => {
        if (!filterPanel.hidden && !filterRoot.contains(e.target)) setFilterOpen(false);
      });

      filterRoot.addEventListener("keydown", (e) => {
        if (e.key === "Escape" && !filterPanel.hidden) { setFilterOpen(false); filterTrigger.focus(); }
      });
    }

    const SLUGS = { sticks: "stiki", devices: "ustroystva" };
    const catalogBase = (() => {
      const p = location.pathname;
      const m = p.match(/^(.*?\/)catalog(?:\.html)?(?:\/(?:stiki|ustroystva)\/(?:index\.html)?)?$/);
      return m ? m[1] : null;
    })();
    let pinned = false;
    const pinUrls = () => {
      if (pinned) return;
      pinned = true;
      document.querySelectorAll("a[href]").forEach((a) => {
        const h = a.getAttribute("href");
        if (h && !h.startsWith("#") && !/^[a-z]+:/i.test(h)) a.setAttribute("href", a.href);
      });
      document.querySelectorAll("img[src], source[src], video[src]").forEach((el) => {
        const v = el.getAttribute("src");
        if (v && !/^[a-z]+:/i.test(v)) el.setAttribute("src", el.src);
      });
      document.querySelectorAll("form[action]").forEach((f) => f.setAttribute("action", f.action));
    };
    const urlFor = (f) => catalogBase + (SLUGS[f] ? "catalog/" + SLUGS[f] + "/" : "catalog");

    const selectTab = (f, push) => {
      tabs.forEach((t) => {
        const on = t.dataset.filter === f;
        t.classList.toggle("is-active", on);
        t.setAttribute("aria-selected", String(on));
      });
      filter = f;
      limit = PAGE;
      render();
      if (push && catalogBase !== null && location.protocol !== "file:") {
        const url = urlFor(f);
        if (url !== location.pathname) {
          pinUrls();
          history.pushState({ catalogFilter: f }, "", url + location.search);
        }
      }
    };

    tabs.forEach((tab) => tab.addEventListener("click", () => selectTab(tab.dataset.filter, true)));
    window.addEventListener("popstate", (e) => {
      const f = (e.state && e.state.catalogFilter) || (Object.keys(SLUGS).find((k) => location.pathname.includes("/catalog/" + SLUGS[k])) || "all");
      selectTab(f, false);
    });
    if (filter !== "all") {
      const startTab = tabs.find((t) => t.dataset.filter === filter);
      if (startTab) tabs.forEach((t) => { const on = t === startTab; t.classList.toggle("is-active", on); t.setAttribute("aria-selected", String(on)); });
    }

    more.addEventListener("click", () => {
      limit += PAGE;
      render();
    });

    root.querySelectorAll("[data-sort]").forEach((opt) => opt.addEventListener("click", () => {
      const price = (c) => Number(c.dataset.price) || 0;
      const by = {
        alpha: (a, b) => a.dataset.name.localeCompare(b.dataset.name, "ru"),
        "price-desc": (a, b) => price(b) - price(a),
        "price-asc": (a, b) => price(a) - price(b),
      }[opt.dataset.sort];
      const sorted = by ? [...cards].sort(by) : cards;
      sorted.forEach((c) => grid.appendChild(c));
      render();
    }));

    render();

    const promo = root.querySelector("[data-promo]");
    if (promo && window.Swiper) {
      new Swiper(promo, {
        rewind: true,
        speed: 600,
        grabCursor: true,
        autoplay: { delay: 6000, disableOnInteraction: false, pauseOnMouseEnter: true },
        pagination: {
          el: root.querySelector("[data-promo-dots]"),
          clickable: true,
          bulletClass: "stick-gallery__dot",
          bulletActiveClass: "is-active",
          bulletElement: "button",
        },
      });
    }
  };

  const initCopy = () => {
    document.querySelectorAll("[data-copy]").forEach((root) => {
      const input = root.querySelector("[data-copy-value]");
      const btn = root.querySelector("[data-copy-btn]");
      const status = root.querySelector("[data-copy-status]");
      let timer = 0;

      const done = (text) => {
        status.textContent = text;
        status.classList.add("is-visible");
        clearTimeout(timer);
        timer = setTimeout(() => status.classList.remove("is-visible"), 2000);
      };

      btn.addEventListener("click", async () => {
        try {
          await navigator.clipboard.writeText(input.value);
          done(KZ ? "Көшірілді" : "Скопировано");
        } catch (e) {
          input.select();
          done(KZ ? "Көшіру үшін Ctrl+C басыңыз" : "Нажмите Ctrl+C, чтобы скопировать");
        }
      });

      input.addEventListener("focus", () => input.select());
    });
  };

  const initHome = () => {
    const reveal = (el, threshold) => {
      if (!("IntersectionObserver" in window)) { el.classList.add("is-active"); return; }
      const io = new IntersectionObserver((entries) => {
        if (!entries[0].isIntersecting) return;
        el.classList.add("is-active");
        io.disconnect();
      }, { threshold });
      io.observe(el);
    };

    document.querySelectorAll("[data-lineup]").forEach((el) => {
      reveal(el, 0.3);
      const last = el.querySelector(".lineup__item:last-child");
      last.addEventListener("transitionend", (e) => {
        if (e.target === last && e.propertyName === "transform") el.classList.add("is-ready");
      });
    });

    document.querySelectorAll("[data-cycle]").forEach((el) => {
      const items = [...el.querySelectorAll("[data-cycle-item]")];
      if (items.length < 2 || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      if (el.closest("[data-showcase]") && window.matchMedia("(min-width: 768px)").matches) return;
      let i = 0;
      setInterval(() => {
        items[i].classList.remove("is-active");
        i = (i + 1) % items.length;
        items[i].classList.add("is-active");
      }, 4000);
    });
  };

  const KZ_PAGES = ["", "about", "news", "catalog", "stick", "device", "faiim", "starter-kit", "referral", "404", "account", "favorites", "settings", "login", "privacy", "terms", "cookie", "consent", "catalog/stiki", "catalog/ustroystva", "news/flagship-almaty", "news/flex-spekto", "starter-set"];

  const langUrl = (lang) => {
    const parts = location.pathname.split("/").filter(Boolean);
    if (["referral-rules", "starter-kit-rules"].includes(parts[0])) {
      const docKz = parts[1] === "kz";
      if ((lang === "kz") === docKz) return null;
      return "/" + parts[0] + "/" + (lang === "kz" ? "kz/" : "") + location.search;
    }
    const isKz = parts[0] === "kz";
    const rest = isKz ? parts.slice(1) : parts;
    let file = rest.join("/").replace(/\.html$/, "");
    if (file === "index") file = "";
    if (lang === "kz") {
      if (isKz) return null;
      return "/kz/" + (KZ_PAGES.includes(file) ? file : "") + location.search;
    }
    if (!isKz) return null;
    return "/" + (file || "") + location.search;
  };

  const initLangSwitch = () => {
    const go = (lang) => {
      const url = langUrl(lang);
      if (url) location.href = url;
    };
    document.querySelectorAll(".header__lang, .auth__lang").forEach((btn) => {
      btn.addEventListener("click", () => go(/\/kz\//.test(location.pathname) ? "ru" : "kz"));
    });
    document.querySelectorAll(".lang-switch").forEach((group) => {
      group.querySelectorAll(".lang-switch__btn").forEach((b) => b.addEventListener("click", () => {
        const lang = b.textContent.trim().toLowerCase();
        if (lang === "ru" || lang === "kz") go(lang);
      }));
    });
  };

  const initMobileMenu = () => {
    const burger = document.querySelector("[data-burger]");
    const menu = document.querySelector("[data-mobile-menu]");
    if (!burger || !menu) return;

    const setOpen = (open) => {
      menu.hidden = !open;
      burger.setAttribute("aria-expanded", String(open));
      burger.setAttribute("aria-label", KZ ? (open ? "Мәзірді жабу" : "Мәзір") : (open ? "Закрыть меню" : "Меню"));
      document.documentElement.style.overflow = open ? "hidden" : "";
    };

    burger.addEventListener("click", () => setOpen(menu.hidden));
    document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !menu.hidden) setOpen(false); });
    window.matchMedia("(min-width: 768px)").addEventListener("change", (e) => { if (e.matches) setOpen(false); });
  };

  const initMobileHome = () => {
    const steps = document.querySelector("[data-msteps]");
    if (steps) {
      const items = [...steps.querySelectorAll("[data-msteps-item]")];
      const video = steps.querySelector("video");
      const scrub = video && steps.closest(".home") && window.matchMedia("(max-width: 767px)").matches && !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      if (scrub) {
        video.removeAttribute("autoplay");
        video.autoplay = false;
        video.loop = false;
        video.preload = "auto";
        video.pause();
        video.addEventListener("play", () => video.pause());
      }
      let ticking = false;
      const update = () => {
        ticking = false;
        const rect = steps.getBoundingClientRect();
        const total = rect.height - window.innerHeight;
        const p = total > 0 ? Math.min(0.999, Math.max(0, -rect.top / total)) : 0;
        const current = Math.floor(p * items.length);
        if (scrub && video.duration) {
          const t = p * (video.duration - 0.05);
          if (Math.abs(video.currentTime - t) > 0.02) video.currentTime = t;
        }
        items.forEach((item, i) => {
          item.classList.toggle("is-active", i === current);
          item.classList.toggle("is-past", i < current);
        });
      };
      window.addEventListener("scroll", () => {
        if (ticking) return;
        ticking = true;
        requestAnimationFrame(update);
      }, { passive: true });
      update();
      if (scrub) video.addEventListener("loadedmetadata", update);
    }

    const features = document.querySelector("[data-features]");
    if (features && window.Swiper) {
      new Swiper(features, {
        slidesPerView: 1,
        spaceBetween: 12,
        autoHeight: true,
        grabCursor: true,
        autoplay: { delay: 5000, disableOnInteraction: true },
      });
    }

    const picker = document.querySelector("[data-picker]");
    if (!picker) return;
    const devices = [...picker.querySelectorAll("[data-picker-device]")];
    const buttons = [...picker.querySelectorAll("[data-picker-color]")];

    const order = buttons.map((b) => b.dataset.pickerColor);
    const n = order.length;
    const pos = new Map();
    let current = 0;
    let queue = Promise.resolve();

    const paint = () => {
      devices.forEach((d) => {
        const off = pos.get(d);
        d.classList.toggle("is-active", off === 0);
        d.dataset.slot = String(off);
      });
      buttons.forEach((b, i) => {
        const on = i === current;
        b.classList.toggle("is-active", on);
        b.setAttribute("aria-checked", String(on));
      });
    };

    const step = (dir) => {
      current = (current + dir + n) % n;
      devices.forEach((d) => {
        let off = pos.get(d) - dir;
        if (off < -2) off += n;
        if (off > n - 2) off -= n;
        const prev = pos.get(d);
        if (Math.abs(off - prev) > 1) {
          d.style.transition = "none";
          d.dataset.slot = String(off > prev ? off + 1 : off - 1);
          d.getBoundingClientRect();
          d.style.transition = "";
        }
        pos.set(d, off);
      });
      paint();
    };

    const select = (key) => {
      const target = order.indexOf(key);
      queue = queue.then(async () => {
        let diff = (target - current + n) % n;
        if (diff === 0) return;
        const dir = diff <= n / 2 ? 1 : -1;
        let count = dir > 0 ? diff : n - diff;
        while (count-- > 0) {
          step(dir);
          if (count > 0) await new Promise((r) => setTimeout(r, 220));
        }
      });
    };

    devices.forEach((d) => {
      let off = order.indexOf(d.dataset.pickerDevice);
      if (off > n - 2) off -= n;
      pos.set(d, off);
    });
    paint();

    buttons.forEach((b) => b.addEventListener("click", () => select(b.dataset.pickerColor)));
  };

  const initReadMore = () => {
    document.querySelectorAll("[data-read-more]").forEach((box) => {
      const text = box.querySelector(".read-more__text");
      const btn = box.querySelector("[data-read-more-btn]");
      const label = btn.firstChild;

      const check = () => {
        if (box.classList.contains("is-open")) return;
        btn.hidden = text.scrollHeight <= text.clientHeight + 1;
      };

      btn.addEventListener("click", () => {
        const open = !box.classList.contains("is-open");
        box.classList.toggle("is-open", open);
        btn.setAttribute("aria-expanded", String(open));
        label.textContent = KZ ? (open ? "Жию " : "Толық көрсету ") : (open ? "Свернуть " : "Показать полностью ");
      });

      check();
      window.addEventListener("resize", check);
    });
  };

  const initShowcase = () => {
    const root = document.querySelector("[data-showcase]");
    if (!root || !window.matchMedia("(min-width: 768px)").matches) return;
    const pin = root.querySelector(".showcase__pin");
    const video = root.querySelector("video");
    const items = [...root.querySelectorAll("[data-cycle-item]")];
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (video && !reduced) {
      video.removeAttribute("autoplay");
      video.loop = false;
      video.preload = "auto";
      const webm = video.dataset.scrubWebm;
      const alpha = webm && video.canPlayType('video/webm; codecs="vp9"') && !/^((?!chrome|android).)*safari/i.test(navigator.userAgent);
      video.src = alpha ? webm : (video.dataset.scrubSrc || video.src);
      video.classList.toggle("is-alpha", Boolean(alpha));
      if (alpha) video.removeAttribute("poster");
      video.pause();
    }

    const fit = () => {
      const need = 664 * (window.innerWidth / 1440);
      const header = document.querySelector(".header");
      root.style.setProperty("--fit", String(Math.min(1, (window.innerHeight - (header ? header.offsetHeight : 0)) / need)));
    };

    let ticking = false;
    const update = () => {
      ticking = false;
      const top = parseFloat(getComputedStyle(pin).top) || 0;
      const rect = root.getBoundingClientRect();
      const total = rect.height - pin.offsetHeight;
      const p = total > 0 ? Math.min(1, Math.max(0, (top - rect.top) / total)) : 0;
      if (video && !reduced && video.duration) {
        const t = p * (video.duration - 0.05);
        if (Math.abs(video.currentTime - t) > 0.02) video.currentTime = t;
      }
      items.forEach((item, i) => item.classList.toggle("is-active", reduced || p >= (i + 1) / (items.length + 1)));
    };
    const onScroll = () => {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(update);
    };

    fit();
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", () => { fit(); update(); });
    if (video) video.addEventListener("loadedmetadata", update);
  };

  const initLineupFit = () => {
    const el = document.querySelector("[data-lineup]");
    if (!el) return;
    const fit = () => {
      if (!window.matchMedia("(min-width: 768px)").matches) { el.style.removeProperty("--lf"); return; }
      const wm = window.innerWidth / 1440;
      const header = document.querySelector(".header");
      const head = el.querySelector(".lineup__head");
      const avail = window.innerHeight - (header ? header.offsetHeight : 80 * wm) - (head ? head.offsetHeight : 0) - 88 * wm;
      el.style.setProperty("--lf", String(Math.min(1, avail / (680 * wm))));
    };
    fit();
    window.addEventListener("resize", fit);
  };

  const initFlavoursFit = () => {
    document.querySelectorAll(".home-flavours, .home .programs, .home .stores, .help .stores").forEach((el) => fitSection(el));
  };

  const fitSection = (el) => {
    const fit = () => {
      el.style.setProperty("--ff", "1");
      if (!window.matchMedia("(min-width: 768px)").matches) return;
      const header = document.querySelector(".header");
      const avail = window.innerHeight - (header ? header.offsetHeight : 0);
      const style = getComputedStyle(el);
      const content = [...el.children].reduce((h, c) => h + c.offsetHeight, 0) + parseFloat(style.rowGap || 0) * (el.children.length - 1) + parseFloat(style.paddingTop) + parseFloat(style.paddingBottom);
      el.style.setProperty("--ff", String(Math.min(1, avail / content)));
    };
    fit();
    window.addEventListener("resize", fit);
    window.addEventListener("load", fit);
  };

  document.documentElement.style.visibility = "visible";

  const initMobilePosters = () => {
    document.querySelectorAll("video").forEach((video) => {
      const sources = [...video.querySelectorAll("source[media]")];
      if (!sources.length) return;
      const pick = [...video.querySelectorAll("source")].find((s) => !s.media || window.matchMedia(s.media).matches);
      if (!pick) return;
      video.querySelectorAll("source").forEach((s) => s.remove());
      video.src = pick.getAttribute("src");
      video.load();
    });
    if (!window.matchMedia("(max-width: 767px)").matches) return;
    document.querySelectorAll("video[data-mobile-poster]").forEach((v) => { v.poster = v.dataset.mobilePoster; });
  };

  const initEqualTexts = () => {
    const groups = [...document.querySelectorAll(".flavours__track, .about-flavours__track")];
    if (!groups.length) return;
    const run = () => {
      groups.forEach((group) => {
        const texts = [...group.querySelectorAll(".flavour__text, .product-card__text")];
        texts.forEach((t) => { t.style.minHeight = ""; });
        const visible = texts.filter((t) => t.offsetParent);
        const max = Math.max(0, ...visible.map((t) => t.getBoundingClientRect().height));
        visible.forEach((t) => { t.style.minHeight = max + "px"; });
      });
    };
    run();
    window.addEventListener("resize", run);
    window.addEventListener("load", run);
    if (document.fonts) document.fonts.ready.then(run);
  };

  const initAlphaVideos = () => {
    const probe = document.createElement("video");
    const safari = /^((?!chrome|android).)*safari/i.test(navigator.userAgent);
    const alpha = !safari && probe.canPlayType('video/webm; codecs="vp9"');
    document.querySelectorAll("video[data-alpha-webm]").forEach((video) => {
      if (alpha) {
        video.src = video.dataset.alphaWebm;
        video.removeAttribute("poster");
        video.classList.add("is-alpha");
      } else if (video.dataset.alphaPack) {
        packVideo(video);
      }
    });
  };

  const packVideo = (video) => {
    const canvas = document.createElement("canvas");
    const gl = canvas.getContext("webgl", { premultipliedAlpha: true, alpha: true });
    if (!gl) return;
    const vs = "attribute vec2 p;varying vec2 v;void main(){v=vec2(p.x*.5+.5,.5-p.y*.5);gl_Position=vec4(p,0.,1.);}";
    const fs = "precision mediump float;uniform sampler2D t;varying vec2 v;void main(){vec3 c=texture2D(t,vec2(v.x,v.y*.5)).rgb;float a=texture2D(t,vec2(v.x,.5+v.y*.5)).r;gl_FragColor=vec4(c*a,a);}";
    const sh = (type, src) => { const o = gl.createShader(type); gl.shaderSource(o, src); gl.compileShader(o); return o; };
    const prog = gl.createProgram();
    gl.attachShader(prog, sh(gl.VERTEX_SHADER, vs));
    gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, fs));
    gl.linkProgram(prog);
    gl.useProgram(prog);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, "p");
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T].forEach((k) => gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE));
    [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER].forEach((k) => gl.texParameteri(gl.TEXTURE_2D, k, gl.LINEAR));

    canvas.className = video.className + " is-alpha";
    canvas.setAttribute("aria-hidden", "true");
    video.removeAttribute("poster");
    video.src = video.dataset.alphaPack;
    video.classList.add("is-packed");
    video.after(canvas);

    const draw = () => {
      if (video.readyState >= 2) {
        const w = video.videoWidth;
        const h = video.videoHeight / 2;
        if (canvas.width !== w || canvas.height !== h) {
          canvas.width = w;
          canvas.height = h;
          gl.viewport(0, 0, w, h);
        }
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, video);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      }
      if (video.requestVideoFrameCallback) video.requestVideoFrameCallback(draw);
      else requestAnimationFrame(draw);
    };
    draw();
  };

  const initVideoReveal = () => {
    document.querySelectorAll("video").forEach((video) => {
      const show = () => video.classList.add("is-loaded");
      if (video.readyState >= 2) show();
      else {
        video.addEventListener("loadeddata", show, { once: true });
        video.addEventListener("playing", show, { once: true });
      }
    });
  };

  const initViewportVideos = () => {
    const videos = [...document.querySelectorAll("video[autoplay]")];
    if (!videos.length || !("IntersectionObserver" in window)) return;

    const visible = new WeakMap();
    videos.forEach((video) => {
      video.muted = true;
      video.playsInline = true;
      video.setAttribute("muted", "");
    });

    const sync = (video) => {
      if (document.hidden || !visible.get(video)) {
        video.pause();
        return;
      }
      video.play().catch(() => {});
    };

    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        visible.set(entry.target, entry.isIntersecting);
        sync(entry.target);
      });
    }, { rootMargin: "100px 0px", threshold: 0.01 });

    videos.forEach((video) => {
      visible.set(video, false);
      observer.observe(video);
    });

    document.addEventListener("visibilitychange", () => {
      videos.forEach(sync);
    });

    const retry = () => videos.forEach((video) => { if (video.paused && visible.get(video) && !video.dataset.scrubSrc) sync(video); });
    ["touchstart", "touchend", "pointerdown", "scroll"].forEach((type) => {
      window.addEventListener(type, retry, { passive: true });
    });
  };

  const initHeaderHide = () => {
    const header = document.querySelector(".header");
    if (!header) return;
    let last = window.scrollY;
    let ticking = false;
    const update = () => {
      ticking = false;
      const y = window.scrollY;
      const busy = header.querySelector('[aria-expanded="true"]');
      if (Math.abs(y - last) < 4) return;
      const hide = y > last && y > header.offsetHeight && !busy;
      header.classList.toggle("is-hidden", hide);
      document.documentElement.classList.toggle("is-header-hidden", hide);
      last = y;
    };
    window.addEventListener("scroll", () => {
      if (!ticking) { ticking = true; requestAnimationFrame(update); }
    }, { passive: true });

    if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
    document.addEventListener("mousemove", (e) => {
      if (!header.classList.contains("is-hidden") || e.clientY > header.offsetHeight + 40) return;
      header.classList.remove("is-hidden");
      document.documentElement.classList.remove("is-header-hidden");
      last = window.scrollY;
    }, { passive: true });
  };

  const initHeroScrollIndicator = () => {
    const indicator = document.querySelector("[data-hero-scroll]");
    if (!indicator) return;

    let ticking = false;
    const update = () => {
      ticking = false;
      indicator.classList.toggle("is-hidden", window.scrollY > 8);
    };

    update();
    window.addEventListener("scroll", () => {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(update);
    }, { passive: true });
  };

  const initDetailsVideo = () => {
    const video = document.querySelector("[data-details-device]");
    if (!video) return;

    const alphaSrc = video.dataset.alphaSrc;
    const alpha = alphaSrc
      && video.canPlayType('video/webm; codecs="vp9"')
      && !/^((?!chrome|android).)*safari/i.test(navigator.userAgent);

    if (!alpha) return;
    video.src = alphaSrc;
    video.classList.add("is-alpha");
    video.removeAttribute("poster");
    video.load();
    video.play().catch(() => {});
  };

  const initFooterAcc = () => {
    document.querySelectorAll("[data-footer-acc], [data-menu-acc]").forEach((btn) => {
      const item = btn.closest("li");
      const sub = item.querySelector("ul");
      btn.addEventListener("click", () => {
        const open = btn.getAttribute("aria-expanded") !== "true";
        btn.setAttribute("aria-expanded", String(open));
        item.classList.toggle("is-open", open);
        sub.hidden = !open;
      });
    });
  };

  document.querySelectorAll(".account-tabs").forEach((tabs) => {
    const active = tabs.querySelector(".is-active");
    if (active) tabs.scrollLeft = active.offsetLeft - tabs.offsetLeft - parseFloat(getComputedStyle(tabs).paddingLeft || 0);
  });

  initCookieConsent();
  initAuth();
  initFaq();
  initProfile();
  initFavList();
  initProductCards();
  initProductSwipers();
  initTabs();
  initShades();
  initHeaderMenus();
  initStick();
  initHeroSound();
  initLoopSliders();
  initMoreList();
  initCatalog();
  initNews();
  initNewsGallery();
  document.querySelectorAll("[data-set-fav]").forEach((btn) => btn.addEventListener("click", () => {
    btn.setAttribute("aria-pressed", String(btn.getAttribute("aria-pressed") !== "true"));
  }));
  initCopy();
  initHome();
  initShowcase();
  initLineupFit();
  initFlavoursFit();
  initMobileMenu();
  initLangSwitch();
  initReadMore();
  initFooterAcc();
  initHeaderHide();
  initHeroScrollIndicator();
  initDetailsVideo();
  initMobilePosters();
  initEqualTexts();
  initAlphaVideos();
  initVideoReveal();
  initViewportVideos();
  initMobileHome();
  document.querySelectorAll("[data-select]").forEach((el) => {
    if (!el.hasAttribute("data-lang-select")) return initSelect(el);
    const current = location.pathname.split("/").filter(Boolean)[0] === "kz" ? "kz" : "ru";
    el.querySelectorAll("[data-lang]").forEach((o) => {
      const on = o.dataset.lang === current;
      o.classList.toggle("is-selected", on);
      o.setAttribute("aria-selected", String(on));
      if (on) el.querySelector("[data-select-value]").textContent = o.textContent;
    });
    initSelect(el, (text, option) => {
      const url = langUrl(option.dataset.lang);
      if (url) location.href = url;
    });
  });
})();
