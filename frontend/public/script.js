document.addEventListener("DOMContentLoaded", () => {
  const form = document.getElementById("userForm");

  form.addEventListener("submit", async (e) => {
    e.preventDefault(); // prevent page reload

    // Collect form data
    const formData = {
      name: form.name.value,
      email: form.email.value,
      department: form.department.value,
    };

    try {
      // Send request to Node (which forwards to Flask)
      const response = await fetch("/api/submit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formData),
      });

      const data = await response.json();
      alert(`✅ Response from backend: ${JSON.stringify(data)}`);
      console.log("✅ Server response:", data);

    } catch (error) {
      console.error("❌ Error submitting form:", error);
      alert("❌ Failed to submit form");
    }
  });
});
