const sidebar = document.querySelector('.sidebar'); // Use the correct selector
const toggleBtn = document.querySelector('.toggle-btn');

toggleBtn.addEventListener('click', () => {
    sidebar.classList.toggle('active');
});

// JavaScript for Admin Price Update (localStorage + optional backend sync)
function updatePrice(itemId) {
    const inputField = document.getElementById(`price-${itemId}`);
    const newPrice = inputField ? inputField.value.trim() : "";
    const parsedPrice = Number(newPrice);

    if (newPrice && Number.isFinite(parsedPrice) && parsedPrice > 0) {
        // Store the updated price in localStorage
        const prices = JSON.parse(localStorage.getItem("prices") || "{}");
        prices[`item-${itemId}`] = `${parsedPrice}/-`;
        localStorage.setItem("prices", JSON.stringify(prices));

        if (typeof fetch === "function") {
            fetch("/api/prices", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ itemId, price: parsedPrice }),
            }).catch(() => {});
        }

        alert(`Price for Item ${itemId} updated to ${parsedPrice}/-`);
        inputField.value = ""; // Clear the input field
    } else {
        alert("Please enter a valid positive price.");
    }
}
