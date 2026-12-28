const display = document.getElementById("display");
let currentValue = "0";
let previousValue = null;
let operator = null;
let waitingForOperand = false;

function formatNumber(value) {
  const number = Number(value);
  if (!Number.isFinite(number)) return "Error";

  const rounded = Number.parseFloat(number.toPrecision(12));
  return String(rounded);
}

function updateDisplay() {
  display.textContent = currentValue;
}

function inputDigit(digit) {
  if (waitingForOperand) {
    currentValue = digit;
    waitingForOperand = false;
  } else {
    currentValue = currentValue === "0" ? digit : currentValue + digit;
  }
  updateDisplay();
}

function inputDecimal() {
  if (waitingForOperand) {
    currentValue = "0.";
    waitingForOperand = false;
  } else if (!currentValue.includes(".")) {
    currentValue += ".";
  }
  updateDisplay();
}

function calculate(first, second, operation) {
  switch (operation) {
    case "+": return first + second;
    case "-": return first - second;
    case "*": return first * second;
    case "/": return second === 0 ? NaN : first / second;
    default: return second;
  }
}

function chooseOperator(nextOperator) {
  const inputValue = Number(currentValue);

  if (operator && !waitingForOperand) {
    const result = calculate(Number(previousValue), inputValue, operator);
    currentValue = formatNumber(result);
    previousValue = currentValue;
  } else {
    previousValue = inputValue;
  }

  operator = nextOperator;
  waitingForOperand = true;
  updateDisplay();
}

function equals() {
  if (operator === null || previousValue === null) return;

  const result = calculate(Number(previousValue), Number(currentValue), operator);
  currentValue = formatNumber(result);
  previousValue = null;
  operator = null;
  waitingForOperand = true;
  updateDisplay();
}

function clear() {
  currentValue = "0";
  previousValue = null;
  operator = null;
  waitingForOperand = false;
  updateDisplay();
}

function toggleSign() {
  if (currentValue === "0" || currentValue === "Error") return;
  currentValue = String(Number(currentValue) * -1);
  updateDisplay();
}

function percent() {
  if (currentValue === "Error") return;
  currentValue = formatNumber(Number(currentValue) / 100);
  updateDisplay();
}

document.querySelector(".keys").addEventListener("click", (event) => {
  const button = event.target.closest("button");
  if (!button) return;

  const value = button.dataset.value;
  const action = button.dataset.action;

  if (value !== undefined) {
    if (value === ".") inputDecimal();
    else if (/[0-9]/.test(value)) inputDigit(value);
    else chooseOperator(value);
  } else if (action === "equals") equals();
  else if (action === "clear") clear();
  else if (action === "sign") toggleSign();
  else if (action === "percent") percent();
});

document.addEventListener("keydown", (event) => {
  if (/^[0-9]$/.test(event.key)) inputDigit(event.key);
  else if (event.key === ".") inputDecimal();
  else if (["+", "-", "*", "/"].includes(event.key)) chooseOperator(event.key);
  else if (event.key === "Enter" || event.key === "=") equals();
  else if (event.key === "Escape" || event.key === "Backspace") clear();
});
