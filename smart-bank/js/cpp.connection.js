const CPP_API = "http://127.0.0.1:8080";

// قراءة الرصيد من C++
async function getCppBalance() {
    try {
        const response = await fetch(`${CPP_API}/balance`);

        if (!response.ok) {
            throw new Error("Failed to get balance");
        }

        const data = await response.json();

        console.log("C++ Balance:", data);

        const balanceElements = [
            "balance",
            "transactionBalance",
            "accountBalance",
            "paymentBalance"
        ];

        balanceElements.forEach(id => {
            const element = document.getElementById(id);

            if (element) {
                element.textContent =
                    Number(data.balance).toLocaleString("en-US") + " EGP";
            }
        });

        return data.balance;

    } catch (error) {
        console.error("C++ Connection Error:", error);
        return null;
    }
}

// الإيداع
async function cppDeposit(amount) {
    const response = await fetch(`${CPP_API}/deposit`, {
        method: "POST",
        headers: {
            "Content-Type": "application/json"
        },
        body: JSON.stringify({ amount: Number(amount) })
    });

    const data = await response.json();
    console.log("Deposit:", data);

    if (!response.ok || data.error) {
        throw new Error(data.error || "Deposit failed");
    }

    await getCppBalance();
    return data;
}

// السحب
async function cppWithdraw(amount) {
    const response = await fetch(`${CPP_API}/withdraw`, {
        method: "POST",
        headers: {
            "Content-Type": "application/json"
        },
        body: JSON.stringify({ amount: Number(amount) })
    });

    const data = await response.json();
    console.log("Withdrawal:", data);

    if (!response.ok || data.error) {
        throw new Error(data.error || "Withdrawal failed");
    }

    await getCppBalance();
    return data;
}

// قراءة الرصيد عند فتح الصفحة
document.addEventListener("DOMContentLoaded", getCppBalance);