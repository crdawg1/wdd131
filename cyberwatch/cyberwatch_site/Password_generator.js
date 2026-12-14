const form=document.getElementById("generator-form");
const lengthInput=document.getElementById("length");
const symbolsCheckbox=document.getElementById("symbols");
const numbersCheckbox=document.getElementById("numbers");
const numberCountInput=document.getElementById("number-count");
const passwordOutput=document.getElementById("password-output");
const copyButton=document.getElementById("copy-button");
const copyStatus=document.getElementById("copy-status");

const letters = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz";
const numbers = "0123456789";
const symbols="!@#$%^&*()_+[]{};:,.<>?";

numbersCheckbox.addEventListener("change", function() {
    numberCountInput.disabled = !numbersCheckbox.checked;

    if (numbersCheckbox.checked) {
    numberCountInput.focus();
    }
});

lengthInput.addEventListener("input", function() {
    const length = Number(lengthInput.value);
    numberCountInput.max = length;

    if (Number(numberCountInput.value) > length) {
        numberCountInput.value=length;
    }
});

function pickRandom(str) {
    const arr = new Uint32Array(1);
    window.crypto.getRandomValues(arr);
    return str[arr[0] % str.length];
}


function generatePassword(length, useSymbols, useNumbers, numberCount) {
    const chars= []
    
    if (useNumbers) {
        for (let i = 0; i < numberCount; i++) {
            chars.push(pickRandom(numbers));
        }
    }

    if (useSymbols && chars.length < length) {
        chars.push(pickRandom(symbols));
    }

    let pool=letters; 
    if (useSymbols) pool += symbols;
    if (useNumbers) pool += numbers;

    while (chars.length < length) {
        chars.push(pickRandom(pool));
    }

    for (let i = chars.length - 1; i > 0; i--) {
        const arr = new Uint32Array(1);
        window.crypto.getRandomValues(arr);

        const j = arr[0] % (i + 1);

        [chars[i], chars[j]] = [chars[j], chars[i]];
    }

    return chars.join("");
}

form.addEventListener("submit", (event) => {
    event.preventDefault();

    const length = Number(lengthInput.value);
    const useSymbols = symbolsCheckbox.checked;
    const useNumbers = numbersCheckbox.checked;
    const numberCount = Number(numberCountInput.value);

    passwordOutput.value = generatePassword(length, useSymbols, useNumbers, numberCount);
   
    copyStatus.textContent = "";

})

copyButton.addEventListener("click", async () => {
    if (!passwordOutput.value)  return;

    try {
        await navigator.clipboard.writeText(passwordOutput.value);
        copyStatus.textContent = "Copied!";
        copyStatus.classList.add("show");

        setTimeout(() => {
            copyStatus.classList.remove("show");
    }, 2000);
    
    } catch (err) { 
        copyStatus.textContent = "Failed to copy.";
    }
});