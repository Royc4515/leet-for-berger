// Adapted from doocs/leetcode (CC BY-SA 4.0): https://github.com/doocs/leetcode/blob/HEAD/solution/0800-0899/0853.Car%20Fleet/Solution.cpp
class Solution {
public:
    // O(n log n) - sort cars from the front; a car starts a new convoy only when it would arrive
    // strictly later than the convoy ahead, otherwise it catches that convoy by the target.
    int carFleet(int target, vector<int>& position, vector<int>& speed) {
        int n = (int)position.size();
        vector<int> order(n);
        iota(order.begin(), order.end(), 0);
        sort(order.begin(), order.end(), [&](int a, int b) { return position[a] > position[b]; });
        int convoys = 0;
        // Arrival time of the convoy ahead as leadDist / leadSpeed; 0 / 1 before the first car.
        long long leadDist = 0, leadSpeed = 1;
        for (int i : order) {
            long long dist = target - position[i];
            // Cross-multiplied in 64 bits: both products reach 10^12, past int range.
            if (dist * leadSpeed > leadDist * speed[i]) {
                convoys++;
                leadDist = dist;
                leadSpeed = speed[i];
            }
        }
        return convoys;
    }
};
