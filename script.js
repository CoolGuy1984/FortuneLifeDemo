// Paste the deployed Google Apps Script web app URL here after setup.
const GOOGLE_SHEETS_ENDPOINT = "https://script.google.com/macros/s/AKfycbz_-85O9h_5mwP6ezNby0V-yMzy7W8GEm6NR0OoAzwj2MEagP0GtOxb5pGPDuIPJGWC2A/exec";

const form = document.querySelector("#contact-form");
const statusLine = document.querySelector("#form-status");
const menuButton = document.querySelector(".menu-toggle");
const navLinks = document.querySelector(".nav-links");

menuButton.addEventListener("click", () => {
  const expanded = menuButton.getAttribute("aria-expanded") === "true";
  menuButton.setAttribute("aria-expanded", String(!expanded));
  navLinks.classList.toggle("open", !expanded);
});

form.addEventListener("reset", () => {
  statusLine.textContent = "";
  statusLine.className = "form-status";
});

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  statusLine.className = "form-status";
  if (!GOOGLE_SHEETS_ENDPOINT) {
    statusLine.textContent = "The form is ready, but the Google Sheets endpoint has not been configured yet.";
    statusLine.classList.add("error");
    return;
  }

  const submitButton = form.querySelector("[type=submit]");
  submitButton.disabled = true;
  statusLine.textContent = "Sending your message…";
  const data = Object.fromEntries(new FormData(form).entries());

  try {
    // Apps Script web apps return opaque cross-origin responses; no-cors allows the POST.
    await fetch(GOOGLE_SHEETS_ENDPOINT, {
      method: "POST",
      mode: "no-cors",
      headers: { "Content-Type": "application/x-www-form-urlencoded;charset=UTF-8" },
      body: new URLSearchParams(data).toString()
    });
    form.reset();
    statusLine.textContent = "Thank you. Your message has been submitted.";
    statusLine.classList.add("success");
  } catch (error) {
    statusLine.textContent = "We could not send your message. Please try again.";
    statusLine.classList.add("error");
  } finally {
    submitButton.disabled = false;
  }
});



