async function sendOTP() {
    let username = document.getElementById("username").value;
    let phone = document.getElementById("phone").value;

    if (!username || !phone) {
        document.getElementById("message").innerText = "Please enter both fields.";
        return;
    }

    try {
        let response = await fetch("/api/users/check-user", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ username, phone }),
        });

        let data = await response.json();

        if (response.ok && data.success) {
            let otp = Math.floor(1000 + Math.random() * 9000); // Generate simulated OTP
            localStorage.setItem("otp", String(otp)); // Store mock OTP locally (for demo only)
            localStorage.setItem("username", username); // Store username for reset
            alert("[MOCK OTP - NO REAL SMS SENT] Demo OTP: " + otp);
            document.getElementById("message").innerText = "[MOCK OTP] Simulated code generated locally (not production SMS).";
            document.getElementById("step1").style.display = "none";
            document.getElementById("step2").style.display = "block";
        } else {
            document.getElementById("message").innerText = data.message || "User verification failed.";
        }
    } catch (error) {
        console.error("Error:", error);
        document.getElementById("message").innerText = "Something went wrong!";
    }
}

function verifyOTP() {
    let userOTP = document.getElementById("otp").value;
    let storedOTP = localStorage.getItem("otp");

    if (userOTP === storedOTP) {
        document.getElementById("message").innerText = "OTP Verified!";
        document.getElementById("step2").style.display = "none";
        document.getElementById("step3").style.display = "block";
    } else {
        document.getElementById("message").innerText = "Invalid OTP. Try again.";
    }
}

async function resetPassword() {
    let newPassword = document.getElementById("newPassword").value;
    let confirmPassword = document.getElementById("confirmPassword").value;
    let username = localStorage.getItem("username"); // Get stored username

    if (!newPassword || newPassword !== confirmPassword) {
        document.getElementById("message").innerText = !newPassword ? "Please enter a new password." : "Passwords do not match!";
        return;
    }

    try {
        let response = await fetch("/api/users/reset-password", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ username, newPassword }),
        });

        let data = await response.json();

        if (response.ok && data.success) {
            const mockSuffix = data.isMock ? " [MOCK DB MODE]" : "";
            alert("Password Reset Successfully!" + mockSuffix + " You can now log in.");
            localStorage.removeItem("otp"); // Clear OTP
            localStorage.removeItem("username"); // Clear stored username
            window.location.href = "../index.html"; // Redirect to login page
        } else {
            document.getElementById("message").innerText = data.message;
        }
    } catch (error) {
        console.error("Error:", error);
        document.getElementById("message").innerText = "Something went wrong!";
    }
}
