class Solution {
public:
    // O(n) time - a start that runs dry at station i rules out every station up to i.
    int canCompleteCircuit(vector<int>& gas, vector<int>& cost) {
        // |total| <= 10^5 * 10^4 = 10^9, so int does not overflow.
        int total = 0, tank = 0, start = 0;
        for (int i = 0; i < (int)gas.size(); ++i) {
            int d = gas[i] - cost[i];
            total += d;
            tank += d;
            if (tank < 0) {
                // Every station since `start` was reached with fuel to spare and still failed
                // here, so starting at one of them with an empty tank fails too.
                start = i + 1;
                tank = 0;
            }
        }
        // The scan only proves the stretch from `start` to the end; the total proves the wrap.
        return total >= 0 ? start : -1;
    }
};
