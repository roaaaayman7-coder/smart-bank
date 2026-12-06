#include <iostream>
#include <string>
#include <fstream>
#include <ctime>
#include <winsock2.h>
#include <ws2tcpip.h>

#pragma comment(lib, "ws2_32.lib")

using namespace std;

double balance = 3500.0;

const string BALANCE_FILE = "balance.txt";
const string HISTORY_FILE = "transactions.txt";

void loadBalance() {
    ifstream file(BALANCE_FILE);

    if (file.is_open()) {
        double savedBalance;

        if (file >> savedBalance && savedBalance >= 0) {
            balance = savedBalance;
        }

        file.close();
    } else {
        balance = 3500.0;
        cout << "Starting with default balance." << endl;
    }
}

void saveBalance() {
    ofstream file(BALANCE_FILE);

    if (file.is_open()) {
        file << balance;
        file.close();
    } else {
        cout << "Error saving balance!" << endl;
    }
}

// ??????? ???? ?? JSON
double getJsonAmount(string request) {
    size_t pos = request.find("\"amount\"");

    if (pos == string::npos) return 0;

    pos = request.find(':', pos);

    if (pos == string::npos) return 0;

    try {
        return stod(request.substr(pos + 1));
    }
    catch (...) {
        return 0;
    }
}

// ??????? ?? ?? JSON
string getJsonString(string request, string key) {
    size_t pos = request.find("\"" + key + "\"");

    if (pos == string::npos) return "";

    pos = request.find(':', pos);

    if (pos == string::npos) return "";

    size_t start = request.find('"', pos + 1);

    if (start == string::npos) return "";

    size_t end = request.find('"', start + 1);

    if (end == string::npos) return "";

    return request.substr(start + 1, end - start - 1);
}

// ??? ??????? ?? ??????? ??????
void saveTransaction(string type, double amount, string receiver = "") {

    ofstream file(HISTORY_FILE, ios::app);

    if (file.is_open()) {

        time_t now = time(0);
        tm* localTime = localtime(&now);

        char dateTime[30];

        strftime(dateTime, sizeof(dateTime),
                 "%Y-%m-%d %H:%M:%S", localTime);

        file << type
             << " | Amount: " << amount << " EGP"
             << " | Balance: " << balance << " EGP";

        if (receiver != "") {
            file << " | Receiver: " << receiver;
        }

        file << " | Date: " << dateTime << endl;

        file.close();

        cout << "Transaction saved: " << type << endl;

    } else {
        cout << "Error saving transaction!" << endl;
    }
}

// ????? ??????? ??????
string makeResponse(string body) {

    string response =
        "HTTP/1.1 200 OK\r\n"
        "Content-Type: application/json; charset=utf-8\r\n"
        "Access-Control-Allow-Origin: *\r\n"
        "Access-Control-Allow-Methods: GET, POST, OPTIONS\r\n"
        "Access-Control-Allow-Headers: Content-Type\r\n"
        "Content-Length: " + to_string(body.size()) + "\r\n"
        "Connection: close\r\n\r\n" + body;

    return response;
}

// ????? ??? ????????
string getTransactionHistory() {

    ifstream file(HISTORY_FILE);

    string line;
    string history = "{\"history\":[";
    bool first = true;

    while (getline(file, line)) {

        if (!first) {
            history += ",";
        }

        string escaped;

        for (char c : line) {
            if (c == '"') escaped += "\\\"";
            else if (c == '\\') escaped += "\\\\";
            else if (c == '\n') escaped += "\\n";
            else if (c == '\r') escaped += "\\r";
            else escaped += c;
        }

        history += "\"" + escaped + "\"";
        first = false;
    }

    history += "]}";

    return history;
}

int main() {

    loadBalance();

    WSADATA wsa;
    SOCKET serverSocket, clientSocket;
    sockaddr_in serverAddress;

    if (WSAStartup(MAKEWORD(2, 2), &wsa) != 0) {
        cout << "Winsock initialization failed!" << endl;
        return 1;
    }

    serverSocket = socket(AF_INET, SOCK_STREAM, 0);

    if (serverSocket == INVALID_SOCKET) {
        cout << "Socket creation failed!" << endl;
        WSACleanup();
        return 1;
    }

    serverAddress.sin_family = AF_INET;
    serverAddress.sin_port = htons(8080);
    serverAddress.sin_addr.s_addr = inet_addr("127.0.0.1");

    if (bind(serverSocket, (sockaddr*)&serverAddress,
             sizeof(serverAddress)) == SOCKET_ERROR) {

        cout << "Port 8080 is busy or unavailable!" << endl;

        closesocket(serverSocket);
        WSACleanup();
        return 1;
    }

    if (listen(serverSocket, 5) == SOCKET_ERROR) {

        cout << "Listen failed!" << endl;

        closesocket(serverSocket);
        WSACleanup();
        return 1;
    }

    cout << "SMART BANK C++ SERVER STARTED!" << endl;
    cout << "Address: http://127.0.0.1:8080" << endl;
    cout << "Loaded Balance: " << balance << " EGP" << endl;
    cout << "Transaction History: " << HISTORY_FILE << endl;

    while (true) {

        clientSocket = accept(serverSocket, NULL, NULL);

        if (clientSocket == INVALID_SOCKET) {
            continue;
        }

        char buffer[8192] = {0};

        int bytesReceived =
            recv(clientSocket, buffer, sizeof(buffer) - 1, 0);

        if (bytesReceived > 0) {

            string request(buffer, bytesReceived);
            string response;

            cout << "\nNew Request Received" << endl;

            if (request.find("OPTIONS ") == 0) {

                response = makeResponse("{}");

            }

            else if (request.find("GET /balance") == 0) {

                response = makeResponse(
                    "{\"balance\":" + to_string(balance) +
                    ",\"currency\":\"EGP\"}"
                );

                cout << "Balance requested: " << balance << endl;

            }

            else if (request.find("GET /history") == 0) {

                response = makeResponse(getTransactionHistory());

                cout << "Transaction history requested." << endl;

            }

            else if (request.find("POST /deposit") == 0 ||
                     request.find("POST /withdraw") == 0 ||
                     request.find("POST /transfer") == 0) {

                double amount = getJsonAmount(request);

                string receiver = getJsonString(request, "receiver");

                if (amount <= 0) {

                    response = makeResponse(
                        "{\"error\":\"Invalid amount\"}"
                    );

                }

                else if (request.find("POST /deposit") == 0) {

                    balance += amount;

                    saveBalance();
                    saveTransaction("Deposit", amount);

                    response = makeResponse(
                        "{\"message\":\"Deposit successful\","
                        "\"balance\":" + to_string(balance) + "}"
                    );

                    cout << "Deposit successful: "
                         << amount << " EGP" << endl;

                }

                else if (amount > balance) {

                    response = makeResponse(
                        "{\"error\":\"Insufficient balance\"}"
                    );

                }

                else if (request.find("POST /transfer") == 0) {

                    if (receiver.empty()) {

                        response = makeResponse(
                            "{\"error\":\"Receiver account is required\"}"
                        );

                    } else {

                        balance -= amount;

                        saveBalance();
                        saveTransaction("Transfer", amount, receiver);

                        response = makeResponse(
                            "{\"message\":\"Transfer successful\","
                            "\"balance\":" + to_string(balance) + "}"
                        );

                        cout << "Transfer successful to account: "
                             << receiver << endl;
                    }

                }

                else {

                    balance -= amount;

                    saveBalance();
                    saveTransaction("Withdrawal", amount);

                    response = makeResponse(
                        "{\"message\":\"Withdrawal successful\","
                        "\"balance\":" + to_string(balance) + "}"
                    );

                    cout << "Withdrawal successful: "
                         << amount << " EGP" << endl;
                }
            }

            else {

                response = makeResponse(
                    "{\"error\":\"Route not found\"}"
                );

            }

            send(clientSocket, response.c_str(),
                 (int)response.size(), 0);
        }

        closesocket(clientSocket);
    }

    closesocket(serverSocket);
    WSACleanup();

    return 0;
}