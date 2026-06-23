const canvas = document.getElementById('visualizerCanvas');
const ctx = canvas.getContext('2d');

// UI Elements
const arraySizeSlider = document.getElementById('arraySize');
const sizeLabel = document.getElementById('sizeLabel');
const sizeValueDisplay = document.getElementById('sizeValueDisplay');
const sortSpeedSlider = document.getElementById('sortSpeed');
const speedLabel = document.getElementById('speedLabel');
const generateBtn = document.getElementById('generateBtn');
const sortBtn = document.getElementById('sortBtn');
const pauseBtn = document.getElementById('pauseBtn');
const stepBtn = document.getElementById('stepBtn');

// Stats Elements
const comparisonsDisplay = document.getElementById('comparisons');
const swapsDisplay = document.getElementById('swaps');
const statusDisplay = document.getElementById('status');
const actionDisplay = document.getElementById('actionDisplay');

// State Variables
let array = [];
let isSorting = false;
let isPaused = false;
let stepRequested = false;
let comparisons = 0;
let swaps = 0;
let delay = 0;

// Algorithm State (for visualization)
let currentLow = -1;
let currentHigh = -1;
let currentPivotIndex = -1;
let currentI = -1;
let currentJ = -1;

// Colors
const COLOR_DEFAULT = 'rgba(0, 243, 255, 0.6)'; // Neon Blue
const COLOR_COMPARE = 'rgba(255, 234, 0, 1)';   // Neon Yellow
const COLOR_SWAP = 'rgba(255, 0, 127, 1)';      // Neon Pink
const COLOR_PIVOT = 'rgba(0, 255, 102, 1)';     // Neon Green
const COLOR_DONE = 'rgba(188, 19, 254, 0.8)';   // Neon Purple
const COLOR_HIGHLIGHT_BG = 'rgba(255, 255, 255, 0.05)';

let activeIndices = new Map(); 

// Resize Canvas
function resizeCanvas() {
    const container = canvas.parentElement;
    canvas.width = container.clientWidth;
    canvas.height = container.clientHeight;
    drawArray();
}
window.addEventListener('resize', resizeCanvas);

// Generate Array
function generateArray(size) {
    array = [];
    activeIndices.clear();
    comparisons = 0;
    swaps = 0;
    currentLow = -1;
    currentHigh = -1;
    currentPivotIndex = -1;
    currentI = -1;
    currentJ = -1;
    isPaused = false;
    stepRequested = false;
    
    updateStats();
    statusDisplay.textContent = 'Ready';
    statusDisplay.style.color = '#fff';
    actionDisplay.textContent = 'Ready to sort';

    for (let i = 0; i < size; i++) {
        array.push(Math.floor(Math.random() * 95) + 5); 
    }
    
    // Normalize for drawing
    const maxVal = Math.max(...array);
    for(let i=0; i<array.length; i++){
        array[i] = array[i] / maxVal * 0.9 + 0.1; // scale to 0.1 - 1.0 range
    }

    drawArray();
}

// Draw Array on Canvas
function drawArray() {
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    
    const barWidth = canvas.width / array.length;
    
    // Draw Active Subarray Background if sorting
    if (isSorting && currentLow !== -1 && currentHigh !== -1) {
        ctx.fillStyle = COLOR_HIGHLIGHT_BG;
        ctx.fillRect(currentLow * barWidth, 0, (currentHigh - currentLow + 1) * barWidth, canvas.height);
    }

    for (let i = 0; i < array.length; i++) {
        let color = COLOR_DEFAULT;
        if (activeIndices.has(i)) color = activeIndices.get(i);
        if (i === currentPivotIndex) color = COLOR_PIVOT;

        const barHeight = array[i] * (canvas.height * 0.8); // Leave 20% room at top for labels
        const x = i * barWidth;
        const y = canvas.height - barHeight;

        // Pedagogical rendering
        ctx.fillStyle = color;
        const margin = Math.max(2, barWidth * 0.1);
        const drawWidth = barWidth - margin * 2;
        const drawX = x + margin;
        
        // Draw block
        ctx.fillRect(drawX, y, drawWidth, barHeight);
        
        // Draw value
        ctx.fillStyle = '#fff';
        ctx.font = `${Math.min(16, drawWidth * 0.5)}px Outfit`;
        ctx.textAlign = 'center';
        const val = Math.round(array[i] * 100);
        ctx.fillText(val, drawX + drawWidth / 2, y - 5);
        
        // Draw pointers
        ctx.font = `${Math.min(14, drawWidth * 0.6)}px Outfit`;
        if (i === currentPivotIndex) {
            ctx.fillStyle = COLOR_PIVOT;
            ctx.fillText('P', drawX + drawWidth / 2, 20);
        }
        if (i === currentI) {
            ctx.fillStyle = COLOR_SWAP;
            ctx.fillText('i', drawX + drawWidth / 2, 40);
        }
        if (i === currentJ) {
            ctx.fillStyle = COLOR_COMPARE;
            ctx.fillText('j', drawX + drawWidth / 2, 60);
        }
    }
}

function updateStats() {
    comparisonsDisplay.textContent = comparisons;
    swapsDisplay.textContent = swaps;
}

// Pause/Step control
async function waitStep() {
    return new Promise(resolve => {
        const check = () => {
            if (!isSorting) {
                resolve();
            } else if (!isPaused) {
                resolve();
            } else if (stepRequested) {
                stepRequested = false;
                resolve();
            } else {
                requestAnimationFrame(check);
            }
        };
        check();
    });
}

async function sleep(ms) {
    if (ms > 0) {
        await new Promise(resolve => setTimeout(resolve, ms));
    } else {
        await new Promise(resolve => requestAnimationFrame(resolve));
    }
    if (isPaused) {
        await waitStep();
    }
}

async function updateState(actionText, cI = currentI, cJ = currentJ, cPivot = currentPivotIndex) {
    actionDisplay.textContent = actionText;
    currentI = cI;
    currentJ = cJ;
    currentPivotIndex = cPivot;
    updateStats();
    drawArray();
    await sleep(delay);
}

// Quicksort implementation
async function partition(low, high) {
    currentLow = low;
    currentHigh = high;
    let pivot = array[high];
    
    await updateState(`Partitioning subarray [${low}..${high}]. Pivot selected at index ${high}.`, currentI, currentJ, high);
    activeIndices.set(high, COLOR_PIVOT);
    
    let i = low - 1;

    for (let j = low; j < high; j++) {
        if (!isSorting) return -1;
        
        comparisons++;
        activeIndices.set(j, COLOR_COMPARE);
        if (i >= low) activeIndices.set(i, COLOR_COMPARE);
        
        await updateState(`Comparing array[${j}] with Pivot.`, i, j, high);

        if (array[j] < pivot) {
            i++;
            await updateState(`array[${j}] < Pivot. Increment i to ${i} and swap array[${i}] with array[${j}].`, i, j, high);
            
            let temp = array[i];
            array[i] = array[j];
            array[j] = temp;
            swaps++;
            
            activeIndices.set(i, COLOR_SWAP);
            activeIndices.set(j, COLOR_SWAP);
            
            await updateState(`Swapped!`, i, j, high);
        } else {
            await updateState(`array[${j}] >= Pivot. No swap.`, i, j, high);
        }
        
        activeIndices.delete(j);
        if (i >= low) activeIndices.delete(i);
    }

    await updateState(`Subarray traversal done. Swapping Pivot to final correct position at index ${i + 1}.`, i, high, high);

    let temp = array[i + 1];
    array[i + 1] = array[high];
    array[high] = temp;
    swaps++;
    
    activeIndices.delete(high);
    activeIndices.set(i + 1, COLOR_DONE);
    
    await updateState(`Pivot placed correctly at ${i + 1}.`, -1, -1, -1);
    
    return i + 1;
}

async function quickSort(low, high) {
    if (low < high && isSorting) {
        let pi = await partition(low, high);
        if (pi === -1) return;
        
        await updateState(`Recursing on left of pivot [${low}..${pi - 1}].`, -1, -1, -1);
        await quickSort(low, pi - 1);
        
        await updateState(`Recursing on right of pivot [${pi + 1}..${high}].`, -1, -1, -1);
        await quickSort(pi + 1, high);
    } else if (low === high) {
        activeIndices.set(low, COLOR_DONE);
    }
}

// Controls
async function startSorting() {
    if (isSorting) return;
    
    isSorting = true;
    isPaused = false;
    stepRequested = false;
    
    generateBtn.disabled = true;
    sortBtn.style.display = 'none';
    pauseBtn.style.display = 'inline-block';
    stepBtn.style.display = 'inline-block';
    arraySizeSlider.disabled = true;
    
    pauseBtn.textContent = 'Pause';
    statusDisplay.textContent = 'Sorting...';
    statusDisplay.style.color = 'var(--neon-green)';
    
    const speedVal = parseInt(sortSpeedSlider.value);
    delay = speedVal === 100 ? 0 : Math.max(0, 500 - speedVal * 5); // slower range for teaching mode

    let startTime = performance.now();
    
    await quickSort(0, array.length - 1);
    
    if (isSorting) {
        let endTime = performance.now();
        statusDisplay.textContent = `Completed in ${((endTime - startTime)/1000).toFixed(2)}s`;
        statusDisplay.style.color = 'var(--neon-purple)';
        actionDisplay.textContent = 'Finished sorting.';
        
        for (let i = 0; i < array.length; i++) {
            activeIndices.set(i, COLOR_DONE);
            if (i % Math.max(1, Math.floor(array.length/50)) === 0) {
                drawArray();
                await sleep(0);
            }
        }
        activeIndices.clear();
        currentLow = -1;
        currentHigh = -1;
        drawArray();
    }
    
    isSorting = false;
    generateBtn.disabled = false;
    sortBtn.style.display = 'inline-block';
    pauseBtn.style.display = 'none';
    stepBtn.style.display = 'none';
    arraySizeSlider.disabled = false;
}

// Event Listeners
arraySizeSlider.addEventListener('input', (e) => {
    sizeLabel.textContent = e.target.value;
    sizeValueDisplay.textContent = e.target.value;
});

arraySizeSlider.addEventListener('change', (e) => {
    generateArray(parseInt(e.target.value));
});

sortSpeedSlider.addEventListener('input', (e) => {
    const val = parseInt(e.target.value);
    speedLabel.textContent = val === 100 ? 'Max' : `${val}%`;
    if (isSorting) delay = val === 100 ? 0 : Math.max(0, 500 - val * 5);
});

generateBtn.addEventListener('click', () => {
    generateArray(parseInt(arraySizeSlider.value));
});

sortBtn.addEventListener('click', startSorting);

pauseBtn.addEventListener('click', () => {
    isPaused = !isPaused;
    pauseBtn.textContent = isPaused ? 'Resume' : 'Pause';
    statusDisplay.textContent = isPaused ? 'Paused' : 'Sorting...';
    statusDisplay.style.color = isPaused ? 'var(--neon-yellow)' : 'var(--neon-green)';
});

stepBtn.addEventListener('click', () => {
    if (!isPaused) {
        isPaused = true;
        pauseBtn.textContent = 'Resume';
        statusDisplay.textContent = 'Paused';
        statusDisplay.style.color = 'var(--neon-yellow)';
    }
    stepRequested = true;
});

// Initial Setup
setTimeout(() => {
    resizeCanvas();
    generateArray(parseInt(arraySizeSlider.value));
}, 100);
