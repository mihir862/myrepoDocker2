document.addEventListener("DOMContentLoaded", () => {
  const form = document.getElementById("userForm");
  const button = form.querySelector('button[type="submit"]');

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (!form.reportValidity()) return;

    const formData = Object.fromEntries(new FormData(form).entries());
    button.disabled = true;
    button.textContent = "Submitting…";

    try {
      const response = await fetch("/api/submit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formData),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || "Submission failed");
      alert(data.message || "Submitted successfully");
      form.reset();
    } catch (error) {
      console.error("Form submission failed:", error);
      alert(error.message || "Unable to submit. Please try again.");
    } finally {
      button.disabled = false;
      button.textContent = "Submit";
    }
  });
});
