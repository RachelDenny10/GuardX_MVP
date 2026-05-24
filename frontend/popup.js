// popup.js - Controls the HTML page that pops up

// 1. Make the "Scan" button work
document.getElementById('scanButton').addEventListener('click', () => {
    // Show a "Scanning" message while we wait for the API
    document.getElementById('status').innerText = 'Scanning content...';
    
    // Send a message to the content.js script in the current tab to start the scraping
    chrome.tabs.query({active: true, currentWindow: true}, function(tabs) {
        chrome.tabs.sendMessage(tabs[0].id, {action: "request_scan"});
    });
});

// 2. Listen for the result coming back from background.js
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
    if (request.action === "scan_result") {
        const resultDiv = document.getElementById('status');
        const data = request.result;

        // --- Handle API Errors ---
        if (data.status === 'error') {
            resultDiv.className = 'warning';
            resultDiv.innerText = `ERROR: ${data.message}`;
            return;
        }

        const score = data.trust_score; 
        const scorePercent = Math.round(score * 100);
        
        resultDiv.classList.remove('safe', 'warning', 'danger');

        // --- Apply the Color-Coded Warning System (Logic) ---
        if (score >= 0.8) {
            resultDiv.className = 'safe';
            resultDiv.innerText = `🟢 SAFE! Trust Score: ${scorePercent}%`;
        } else if (score >= 0.4) {
            resultDiv.className = 'warning';
            resultDiv.innerText = `🟡 CAUTION! Trust Score: ${scorePercent}% - Suspicious elements detected.`;
        } else {
            resultDiv.className = 'danger';
            resultDiv.innerText = `🔴 DANGER! Trust Score: ${scorePercent}% - PHISHING/SPAM RISK!`;
        }
    }
});