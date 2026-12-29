// Adapted from doocs/leetcode (CC BY-SA 4.0): https://github.com/doocs/leetcode/blob/HEAD/solution/0800-0899/0846.Hand%20of%20Straights/Solution.cpp
class Solution {
public:
    // O(n log n) time - the smallest card left can only start a group, so that group is forced.
    bool isNStraightHand(vector<int>& hand, int groupSize) {
        if (hand.size() % groupSize) {
            return false;
        }
        // std::map keeps the distinct values in ascending order.
        map<int, int> cnt;
        for (int x : hand) {
            ++cnt[x];
        }
        for (auto& [x, c0] : cnt) {
            int c = c0;
            if (c == 0) {
                continue;
            }
            // All c copies of x start their own group, so each next value needs c copies too.
            for (int y = x; y < x + groupSize; ++y) {
                auto it = cnt.find(y);
                if (it == cnt.end() || it->second < c) {
                    return false;
                }
                it->second -= c;
            }
        }
        return true;
    }
};
