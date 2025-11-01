const FIXED_BUFF_HEROES = ["JESSIE", "JASSER", "SEO-YOON"];
const formatter = new Intl.NumberFormat('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 0 });

document.addEventListener('DOMContentLoaded', () => {
    lucide.createIcons();
    document.querySelectorAll('input[name="rally_role"]').forEach(radio => radio.addEventListener('change', updateRoleDescription));
    updateRoleDescription();
});

const RATIOS = {
    LEADER: { I: 0.2, L: 0.4, M: 0.4 },
    JOINER: { I: 0.2, L: 0.4, M: 0.4 }
};

function updateRoleDescription() {
    const role = document.querySelector('input[name="rally_role"]:checked').value;
    const desc = document.getElementById('role_description');
    if (role === 'LEADER') {
        desc.innerHTML = `You are the <strong>Rally Leader</strong>. The calculation prioritises your first march (Main Hero) and then fills the remaining marches using the depleted troop stock.`;
    } else {
        desc.innerHTML = `You are a <strong>Rally Joiner</strong>. The calculation assumes the full troop stock is available for every march sequentially, assigning buff heroes starting from the first march.`;
    }
}

function getInputs() {
    const R = parseFloat(document.getElementById('march_capacity').value) || 0;
    const N = parseInt(document.getElementById('total_marches').value, 10) || 0;
    const ITotal = parseFloat(document.getElementById('available_infantry').value) || 0;
    const LTotal = parseFloat(document.getElementById('available_lancer').value) || 0;
    const MTotal = parseFloat(document.getElementById('available_marksman').value) || 0;
    const role = document.querySelector('input[name="rally_role"]:checked').value;

    if (R <= 0 || (ITotal + LTotal + MTotal <= 0) || N <= 0) return null;
    return { R, N, ITotal, LTotal, MTotal, role };
}

function calculateStrategy() {
    const inputs = getInputs();
    const planCards = document.getElementById('march-plan-cards');
    planCards.innerHTML = '';
    if (!inputs) return;

    const { R, N, ITotal, LTotal, MTotal, role } = inputs;
    const target = RATIOS[role];

    let I_remaining = ITotal, L_remaining = LTotal, M_remaining = MTotal;
    let marchPlan = [];
    let totalSentI = 0, totalSentL = 0, totalSentM = 0;

    for (let k = 1; k <= N; k++) {
        const marchType = (role === 'LEADER' && k === 1) ? 'LEADER' : 'JOINER';
        const R_i = R * target.I, R_l = R * target.L, R_m = R * target.M;
        let I_k = 0, L_k = 0, M_k = 0;

        const currentI_pool = (marchType === 'LEADER' && role === 'LEADER') ? ITotal : I_remaining;
        const currentL_pool = (marchType === 'LEADER' && role === 'LEADER') ? LTotal : L_remaining;
        const currentM_pool = (marchType === 'LEADER' && role === 'LEADER') ? MTotal : M_remaining;

        if (currentI_pool + currentL_pool + currentM_pool > 0) {
            const alpha_i = R_i > 0 ? currentI_pool / R_i : 1;
            const alpha_l = R_l > 0 ? currentL_pool / R_l : 1;
            const alpha_m = R_m > 0 ? currentM_pool / R_m : 1;
            const alpha = Math.min(alpha_i, alpha_l, alpha_m, 1);

            let I_prop = R_i * alpha;
            let L_prop = R_l * alpha;
            let M_prop = R_m * alpha;

            const totalProp = I_prop + L_prop + M_prop;
            let capacityRemaining = R - totalProp;

            const I_pool_rem = currentI_pool - I_prop;
            const L_pool_rem = currentL_pool - L_prop;
            const M_pool_rem = currentM_pool - M_prop;
            let dumpAmount = Math.min(capacityRemaining, I_pool_rem + L_pool_rem + M_pool_rem);

            const L_dump = Math.min(dumpAmount, L_pool_rem); L_prop += L_dump; dumpAmount -= L_dump;
            const M_dump = Math.min(dumpAmount, M_pool_rem); M_prop += M_dump; dumpAmount -= M_dump;
            const I_dump = Math.min(dumpAmount, I_pool_rem); I_prop += I_dump;

            I_k = I_prop; L_k = L_prop; M_k = M_prop;
        }

        if (marchType === 'LEADER' && role === 'LEADER') {
            I_remaining = Math.max(0, ITotal - I_k);
            L_remaining = Math.max(0, LTotal - L_k);
            M_remaining = Math.max(0, MTotal - M_k);
        } else {
            I_remaining = Math.max(0, I_remaining - I_k);
            L_remaining = Math.max(0, L_remaining - L_k);
            M_remaining = Math.max(0, M_remaining - M_k);
        }

        totalSentI += I_k; totalSentL += L_k; totalSentM += M_k;
        marchPlan.push({ k, I: I_k, L: L_k, M: M_k, type: marchType });
    }

    renderMarchCards(marchPlan, R, totalSentI, totalSentL, totalSentM, I_remaining, L_remaining, M_remaining);
}

function renderMarchCards(marchPlan, R, totalSentI, totalSentL, totalSentM, I_remaining, L_remaining, M_remaining) {
    const planCards = document.getElementById('march-plan-cards');
    planCards.innerHTML = '';

    let joinerBuffIndex = 0;

    marchPlan.forEach(march => {
        const { k, I, L, M, type } = march;
        const totalK = Math.round(I + L + M);
        const I_display = Math.round(I), L_display = Math.round(L), M_display = Math.round(M);

        // Hero Name
        let heroName = '--';
        if (type === 'LEADER') heroName = 'Rally Leader';
        else if (type === 'JOINER') {
            heroName = joinerBuffIndex < FIXED_BUFF_HEROES.length ? FIXED_BUFF_HEROES[joinerBuffIndex++] : 'No Buff Hero';
        }

        // Status
        let statusText = '';
        if (totalK <= 0) statusText = 'Troops depleted';
        else if (totalK >= R) statusText = 'Full capacity';
        else statusText = `Short ${formatter.format(R - totalK)}`;

        // Border colors by type
        let borderColor = 'border-gray-200';
        if (totalK <= 0) borderColor = 'border-b-red-500';
        else if (type === 'LEADER') borderColor = 'border-b-yellow-500';
        else if (type === 'JOINER') borderColor = 'border-b-blue-500';

        // Create card
        const card = document.createElement('div');
        card.className = `p-5 bg-white rounded-md shadow border border-gray-200 border-b-4 ${borderColor}`;

        card.innerHTML = `
            <div class="flex justify-between items-center mb-2">
                <span class="font-semibold">Rally #${k}</span>
                <span class="text-sm">${type}</span>
            </div>
            <div class="mb-2 text-gray-800">Hero: ${heroName}</div>
            <div class="flex justify-between text-gray-700 text-sm mb-2">
                <span>Inf: ${formatter.format(I_display)}</span>
                <span>Lan: ${formatter.format(L_display)}</span>
                <span>Mar: ${formatter.format(M_display)}</span>
            </div>
            <div class="text-gray-500 text-xs">${statusText}</div>
        `;

        planCards.appendChild(card);
    });

    // --- Leftover Troops Summary ---
    const hasLeftovers = I_remaining > 0 || L_remaining > 0 || M_remaining > 0;
    const leftoverCard = document.createElement('div');
    leftoverCard.className = `mt-6 p-5 rounded-md  bg-white  text-sm`;

    if (hasLeftovers) {
        leftoverCard.innerHTML = `
            <div class="font-semibold mb-1 text-gray-800">Troops Remaining:</div>
            <div class="flex justify-between text-gray-700">
                <span>Inf: ${formatter.format(I_remaining)}</span>
                <span>Lan: ${formatter.format(L_remaining)}</span>
                <span>Mar: ${formatter.format(M_remaining)}</span>
            </div>
        `;
    } else {
        leftoverCard.innerHTML = `<div class="font-semibold text-center text-gray-700">All troops allocated</div>`;
    }

    planCards.appendChild(leftoverCard);
}


