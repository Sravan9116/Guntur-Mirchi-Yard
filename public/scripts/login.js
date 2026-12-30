document.getElementById('LoginForm').addEventListener('submit', async function (e) {
    e.preventDefault(); // Prevent default form submission

    const username = document.getElementById('username').value;
    const password = document.getElementById('password').value;

    const data = { username, password };

    try {
        console.log('Sending login request with data:', data);
        const response = await fetch('/api/users/login', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify(data),
        });

        const result = await response.json();
        console.log("API Response:", result); // Debugging response

        if (response.ok) {
            const modeLabel = result.isMock ? ' [MOCK DB MODE - NOT PRODUCTION]' : '';
            alert('Login successful' + modeLabel);

            // ✅ Store user details with profile picture
            const userDetails = { 
                username: result.user?.username || "Unknown", 
                userId: result.user?.userid || "N/A",
                profilePic: result.user?.profilePic || "assets/mirchi.png",
                isMock: Boolean(result.isMock)
            };

            localStorage.setItem('userDetails', JSON.stringify(userDetails));
            localStorage.setItem('authToken', result.token);

            console.log("Stored user details:", localStorage.getItem("userDetails")); // Debug
            window.location.href = 'public/Main Page.html';
        } else {
            alert('Error: ' + (result.message || "Login failed"));
        }
    } catch (error) {
        alert('Error connecting to the server');
        console.error(error);
    }
});

// ✅ Password visibility toggle
const passwordField = document.getElementById("password");
const togglePassword = document.getElementById("togglePassword");

if (togglePassword && passwordField) {
    togglePassword.addEventListener("mousedown", () => passwordField.type = "text");
    togglePassword.addEventListener("mouseup", () => passwordField.type = "password");
    togglePassword.addEventListener("mouseleave", () => passwordField.type = "password");
}