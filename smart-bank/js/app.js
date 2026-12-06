document.addEventListener("DOMContentLoaded", async function () {

    // =====================================
    // أدوات مساعدة
    // =====================================

    const API = "http://127.0.0.1:8080";
    const successColor = "#55d9ed";
    const errorColor = "#ff5b70";

    function getSavedArray(key) {
        try {
            const data = JSON.parse(localStorage.getItem(key)) || [];
            return Array.isArray(data) ? data : [];
        } catch (error) {
            return [];
        }
    }

    function showMessage(element, text, color) {
        if (!element) return;
        element.textContent = text;
        element.style.color = color;
    }

    // =====================================
    // الاتصال بسيرفر C++
    // =====================================

    async function cppRequest(path, amount) {
        try {
            const response = await fetch(API + path, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    amount: Number(amount)
                })
            });

            const data = await response.json();

            if (!response.ok || data.error) {
                throw new Error(data.error || "فشلت العملية");
            }

            balance = Number(data.balance);
            localStorage.setItem("smartBankBalance", balance);
            updateBalance();

            return data;

        } catch (error) {
            console.error("C++ Request Error:", error);
            throw error;
        }
    }

    // =====================================
    // التحويل إلى C++
    // =====================================

    async function cppTransfer(amount, receiver) {
        try {
            const response = await fetch(API + "/transfer", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    amount: Number(amount),
                    receiver: receiver
                })
            });

            const data = await response.json();

            if (!response.ok || data.error) {
                throw new Error(data.error || "فشل التحويل");
            }

            balance = Number(data.balance);
            localStorage.setItem("smartBankBalance", balance);
            updateBalance();

            return data;

        } catch (error) {
            console.error("Transfer Error:", error);
            throw error;
        }
    }

    async function cppGetBalance() {
        const response = await fetch(API + "/balance");

        if (!response.ok) {
            throw new Error("تعذر قراءة الرصيد");
        }

        const data = await response.json();
        balance = Number(data.balance);

        if (!Number.isFinite(balance)) {
            throw new Error("الرصيد غير صالح");
        }

        localStorage.setItem("smartBankBalance", balance);
        updateBalance();
    }

    // =====================================
    // الإشعارات
    // =====================================

    let notifications = getSavedArray("smartBankNotifications");

    function addNotification(message) {
        notifications = getSavedArray("smartBankNotifications");

        notifications.unshift({
            message: message,
            date: new Date().toLocaleString("ar-EG")
        });

        notifications = notifications.slice(0, 20);

        localStorage.setItem(
            "smartBankNotifications",
            JSON.stringify(notifications)
        );
    }

    function displayNotifications() {
        const count = document.getElementById("notificationCount");
        const list = document.getElementById("notificationList");

        if (!count || !list) return;

        notifications = getSavedArray("smartBankNotifications");

        count.textContent = notifications.length;
        count.style.display = notifications.length ? "flex" : "none";

        list.innerHTML = "";

        if (notifications.length === 0) {
            list.innerHTML =
                '<p class="empty-notifications">لا توجد إشعارات حتى الآن</p>';
            return;
        }

        notifications.forEach(function (item) {
            const notification = document.createElement("div");
            notification.className = "notification-item";

            const message = document.createElement("div");
            message.textContent = item.message;

            const date = document.createElement("span");
            date.className = "notification-date";
            date.textContent = item.date || "";

            notification.appendChild(message);
            notification.appendChild(date);
            list.appendChild(notification);
        });
    }

    displayNotifications();

    // =====================================
    // تسجيل الدخول
    // =====================================

    const loginForm = document.getElementById("loginForm");

    if (loginForm) {
        loginForm.addEventListener("submit", function (e) {
            e.preventDefault();

            const username = document.getElementById("username").value.trim();
            const password = document.getElementById("password").value;
            const message = document.getElementById("loginMessage");

            if (username === "admin" && password === "1234") {
                showMessage(message, "تم تسجيل الدخول بنجاح", successColor);
                addNotification("تم تسجيل الدخول بنجاح");

                setTimeout(function () {
                    window.location.href = "dashboard.html";
                }, 700);

            } else {
                showMessage(
                    message,
                    "اسم المستخدم أو كلمة المرور غير صحيحة",
                    errorColor
                );
            }
        });
    }

    // =====================================
    // تسجيل الخروج
    // =====================================

    const logoutBtn = document.getElementById("logoutBtn");

    if (logoutBtn) {
        logoutBtn.addEventListener("click", function () {
            if (confirm("هل تريد تسجيل الخروج؟")) {
                window.location.href = "index.html";
            }
        });
    }

    // =====================================
    // الرصيد الأساسي
    // =====================================

    let balance = Number(localStorage.getItem("smartBankBalance")) || 0;

    function updateBalance() {
        const ids = [
            "balance",
            "transactionBalance",
            "accountBalance",
            "paymentBalance"
        ];

        ids.forEach(function (id) {
            const element = document.getElementById(id);

            if (element) {
                element.textContent =
                    balance.toLocaleString("en-US") + " جنيه";
            }
        });
    }

    try {
        await cppGetBalance();
    } catch (error) {
        console.error("C++ Connection Error:", error);

        const connectionMessage =
            document.getElementById("connectionMessage");

        showMessage(
            connectionMessage,
            "تعذر الاتصال بسيرفر C++",
            errorColor
        );
    }

    let history = getSavedArray("smartBankHistory");

    function saveBalance() {
        localStorage.setItem("smartBankBalance", balance);
        updateBalance();
    }

    // =====================================
    // سجل العمليات المحلي
    // =====================================

    function displayHistory() {
        const table = document.getElementById("transactionHistory");

        if (!table) return;

        table.innerHTML = "";

        if (history.length === 0) {
            table.innerHTML = `
                <tr>
                    <td colspan="4" style="text-align:center;">
                        لا توجد عمليات حتى الآن
                    </td>
                </tr>
            `;
            return;
        }

        history.forEach(function (item) {
            const row = document.createElement("tr");

            [
                item.type,
                Number(item.amount).toLocaleString("en-US") + " جنيه",
                item.date,
                "ناجحة"
            ].forEach(function (value) {
                const cell = document.createElement("td");
                cell.textContent = value;
                row.appendChild(cell);
            });

            table.appendChild(row);
        });
    }

    function addTransaction(type, amount) {
        history = getSavedArray("smartBankHistory");

        history.unshift({
            type: type,
            amount: amount,
            date: new Date().toLocaleString("ar-EG")
        });

        localStorage.setItem(
            "smartBankHistory",
            JSON.stringify(history)
        );

        addNotification(
            "تم تنفيذ " + type + " بمبلغ " +
            amount.toLocaleString("en-US") + " جنيه"
        );
    }

    updateBalance();
    displayHistory();

    // =====================================
    // الإيداع
    // =====================================

    const depositBtn = document.getElementById("depositBtn");

    if (depositBtn) {
        depositBtn.addEventListener("click", async function () {

            const input = document.getElementById("depositAmount");
            const amount = Number(input.value);
            const message = document.getElementById("depositMessage");

            if (!Number.isFinite(amount) || amount <= 0) {
                showMessage(message, "من فضلك أدخل مبلغًا صحيحًا", errorColor);
                return;
            }

            depositBtn.disabled = true;

            try {
                await cppRequest("/deposit", amount);

                saveBalance();
                addTransaction("إيداع", amount);
                displayHistory();

                showMessage(message, "تم الإيداع بنجاح", successColor);
                input.value = "";

            } catch (error) {
                showMessage(message, "فشل الإيداع: " + error.message, errorColor);
            } finally {
                depositBtn.disabled = false;
            }
        });
    }

    // =====================================
    // السحب
    // =====================================

    const withdrawBtn = document.getElementById("withdrawBtn");

    if (withdrawBtn) {
        withdrawBtn.addEventListener("click", async function () {

            const input = document.getElementById("withdrawAmount");
            const amount = Number(input.value);
            const message = document.getElementById("withdrawMessage");

            if (!Number.isFinite(amount) || amount <= 0) {
                showMessage(message, "من فضلك أدخل مبلغًا صحيحًا", errorColor);
                return;
            }

            withdrawBtn.disabled = true;

            try {
                await cppRequest("/withdraw", amount);

                saveBalance();
                addTransaction("سحب", amount);
                displayHistory();

                showMessage(message, "تم السحب بنجاح", successColor);
                input.value = "";

            } catch (error) {
                showMessage(message, "فشل السحب: " + error.message, errorColor);
            } finally {
                withdrawBtn.disabled = false;
            }
        });
    }

    // =====================================
    // التحويل التجريبي
    // =====================================

    const transferBtn = document.getElementById("transferBtn");

    if (transferBtn) {
        transferBtn.addEventListener("click", async function () {

            const receiverElement =
                document.getElementById("receiverAccount");

            const input = document.getElementById("transferAmount");
            const amount = Number(input.value);
            const message = document.getElementById("transferMessage");

            if (!receiverElement) return;

            const receiver = receiverElement.value.trim();

            if (!receiver) {
                showMessage(message, "أدخل رقم حساب المستلم", errorColor);
                return;
            }

            if (!Number.isFinite(amount) || amount <= 0) {
                showMessage(message, "من فضلك أدخل مبلغًا صحيحًا", errorColor);
                return;
            }

            transferBtn.disabled = true;

            try {
                await cppTransfer(amount, receiver);

                saveBalance();
                addTransaction("تحويل إلى حساب " + receiver, amount);
                displayHistory();

                showMessage(message, "تم التحويل التجريبي بنجاح", successColor);

                receiverElement.value = "";
                input.value = "";

            } catch (error) {
                showMessage(message, "فشل التحويل: " + error.message, errorColor);
            } finally {
                transferBtn.disabled = false;
            }
        });
    }

    // =====================================
    // الادخار
    // =====================================

    let savingsBalance =
        Number(localStorage.getItem("smartBankSavings")) || 0;

    const savingsBalanceElement =
        document.getElementById("savingsBalance");

    const saveMoneyBtn =
        document.getElementById("saveMoneyBtn");

    function updateSavingsBalance() {
        if (savingsBalanceElement) {
            savingsBalanceElement.textContent =
                savingsBalance.toLocaleString("en-US") + " جنيه";
        }
    }

    updateSavingsBalance();

    if (saveMoneyBtn) {
        saveMoneyBtn.addEventListener("click", async function () {

            const input = document.getElementById("savingAmount");
            const amount = Number(input.value);
            const message = document.getElementById("savingsMessage");

            if (!Number.isFinite(amount) || amount <= 0) {
                showMessage(message, "من فضلك أدخل مبلغًا صحيحًا", errorColor);
                return;
            }

            saveMoneyBtn.disabled = true;

            try {
                await cppRequest("/withdraw", amount);

                savingsBalance += amount;

                saveBalance();

                localStorage.setItem(
                    "smartBankSavings",
                    savingsBalance
                );

                addTransaction("إضافة للادخار", amount);
                displayHistory();
                updateSavingsBalance();

                showMessage(
                    message,
                    "تم تحويل المبلغ إلى المدخرات بنجاح",
                    successColor
                );

                input.value = "";

            } catch (error) {
                showMessage(message, "فشل الادخار: " + error.message, errorColor);
            } finally {
                saveMoneyBtn.disabled = false;
            }
        });
    }

    // =====================================
    // المكافآت
    // =====================================

    let savedPoints = localStorage.getItem("smartBankPoints");

    let rewardPoints = savedPoints === null
        ? 1000
        : Number(savedPoints);

    if (!Number.isFinite(rewardPoints) || rewardPoints < 0) {
        rewardPoints = 1000;
    }

    localStorage.setItem("smartBankPoints", rewardPoints);

    const rewardPointsElement =
        document.getElementById("rewardPoints");

    const redeemButtons =
        document.querySelectorAll(".redeemBtn");

    const rewardsMessage =
        document.getElementById("rewardsMessage");

    if (rewardPointsElement) {
        rewardPointsElement.textContent = rewardPoints;
    }

    redeemButtons.forEach(function (button) {
        button.addEventListener("click", function () {

            const points = Number(button.dataset.points);

            if (!Number.isFinite(points) || points <= 0) return;

            if (points > rewardPoints) {
                showMessage(rewardsMessage, "رصيد النقاط غير كافٍ", errorColor);
                return;
            }

            rewardPoints -= points;

            localStorage.setItem("smartBankPoints", rewardPoints);

            if (rewardPointsElement) {
                rewardPointsElement.textContent = rewardPoints;
            }

            showMessage(
                rewardsMessage,
                "تم استبدال النقاط بنجاح! هذه مكافأة تجريبية.",
                successColor
            );

            addNotification("تم استبدال " + points + " نقطة من المكافآت");
        });
    });

    // =====================================
    // المدفوعات
    // =====================================

    let paymentHistory = getSavedArray("smartBankPayments");

    const paymentHistoryElement =
        document.getElementById("paymentHistory");

    const payButtons = document.querySelectorAll(".payBtn");

    function displayPaymentHistory() {
        if (!paymentHistoryElement) return;

        paymentHistoryElement.innerHTML = "";

        if (paymentHistory.length === 0) {
            paymentHistoryElement.innerHTML = `
                <tr>
                    <td colspan="4">لا توجد مدفوعات حتى الآن</td>
                </tr>
            `;
            return;
        }

        paymentHistory.forEach(function (item) {

            const row = document.createElement("tr");

            [
                item.type,
                Number(item.amount).toLocaleString("en-US") + " جنيه",
                item.date,
                "ناجحة"
            ].forEach(function (value) {
                const cell = document.createElement("td");
                cell.textContent = value;
                row.appendChild(cell);
            });

            paymentHistoryElement.appendChild(row);
        });
    }

    displayPaymentHistory();

    payButtons.forEach(function (button) {

        button.addEventListener("click", async function () {

            const inputId = button.dataset.input;
            const type = button.dataset.type;
            const input = document.getElementById(inputId);

            if (!input) return;

            const amount = Number(input.value);

            const message =
                button.parentElement.querySelector(".message");

            if (!Number.isFinite(amount) || amount <= 0) {
                showMessage(message, "من فضلك أدخل مبلغًا صحيحًا", errorColor);
                return;
            }

            button.disabled = true;

            try {
                await cppRequest("/withdraw", amount);

                saveBalance();

                paymentHistory = getSavedArray("smartBankPayments");

                paymentHistory.unshift({
                    type: type,
                    amount: amount,
                    date: new Date().toLocaleString("ar-EG")
                });

                localStorage.setItem(
                    "smartBankPayments",
                    JSON.stringify(paymentHistory)
                );

                addTransaction("دفع " + type, amount);

                displayHistory();
                displayPaymentHistory();

                showMessage(
                    message,
                    "تم دفع الفاتورة التجريبية بنجاح",
                    successColor
                );

                input.value = "";

            } catch (error) {
                showMessage(message, "فشل الدفع: " + error.message, errorColor);
            } finally {
                button.disabled = false;
            }
        });
    });

    // =====================================
    // التقارير
    // =====================================

    function showReportValue(id, value) {
        const element = document.getElementById(id);

        if (element) {
            element.textContent =
                Number(value).toLocaleString("en-US");
        }
    }

    const reportBalance = balance;

    const reportSavings =
        Number(localStorage.getItem("smartBankSavings")) || 0;

    const reportTransactions =
        getSavedArray("smartBankHistory");

    let reportDeposits = 0;
    let reportWithdrawals = 0;
    let reportDepositCount = 0;
    let reportWithdrawCount = 0;
    let reportTransferCount = 0;
    let reportSavingsCount = 0;
    let reportPaymentCount = 0;

    reportTransactions.forEach(function (item) {

        const amount = Number(item.amount) || 0;
        const type = String(item.type || "");

        if (type === "إيداع") {
            reportDeposits += amount;
            reportDepositCount++;
        } else if (type === "سحب") {
            reportWithdrawals += amount;
            reportWithdrawCount++;
        } else if (type.startsWith("تحويل")) {
            reportTransferCount++;
        } else if (type === "إضافة للادخار") {
            reportSavingsCount++;
        } else if (type.startsWith("دفع ")) {
            reportPaymentCount++;
        }
    });

    const reportPaymentsTotal = getSavedArray("smartBankPayments").reduce(
        function (total, item) {
            return total + (Number(item.amount) || 0);
        },
        0
    );

    showReportValue("reportBalance", reportBalance);
    showReportValue("reportDeposits", reportDeposits);
    showReportValue("reportWithdrawals", reportWithdrawals);
    showReportValue("reportPayments", reportPaymentsTotal);
    showReportValue("reportTransactions", reportTransactions.length);
    showReportValue("reportSavings", reportSavings);

    showReportValue("depositCount", reportDepositCount);
    showReportValue("withdrawCount", reportWithdrawCount);
    showReportValue("transferCount", reportTransferCount);
    showReportValue("paymentCount", reportPaymentCount);

    // =====================================
    // حالة البطاقة
    // =====================================

    let cardActive = localStorage.getItem("smartBankCardStatus");

    if (cardActive === null) {
        cardActive = "active";
        localStorage.setItem("smartBankCardStatus", cardActive);
    }

    const cardStatus = document.getElementById("cardStatus");
    const toggleCardBtn = document.getElementById("toggleCardBtn");

    function updateCardStatus() {
        if (!cardStatus || !toggleCardBtn) return;

        if (cardActive === "active") {
            cardStatus.textContent = "البطاقة مفعلة";
            cardStatus.style.color = successColor;
            toggleCardBtn.textContent = "إيقاف البطاقة";
        } else {
            cardStatus.textContent = "البطاقة متوقفة";
            cardStatus.style.color = errorColor;
            toggleCardBtn.textContent = "تفعيل البطاقة";
        }
    }

    updateCardStatus();

    if (toggleCardBtn) {
        toggleCardBtn.addEventListener("click", function () {

            cardActive =
                cardActive === "active" ? "inactive" : "active";

            localStorage.setItem("smartBankCardStatus", cardActive);

            updateCardStatus();

            addNotification(
                cardActive === "active"
                    ? "تم تفعيل البطاقة التجريبية"
                    : "تم إيقاف البطاقة التجريبية"
            );
        });
    }

});