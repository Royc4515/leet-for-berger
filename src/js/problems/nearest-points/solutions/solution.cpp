class Solution {
public:
    // O(n log k) time - a max-heap holds the k best points so far; its root is the one to beat.
    vector<vector<int>> kClosest(vector<vector<int>>& points, int k) {
        // Squared distance, then x, then y: a strict order, so ties at the cut-off follow the rule.
        // The tuple compares lexicographically, which is exactly that rule.
        auto key = [](const vector<int>& p) { return make_tuple(p[0] * p[0] + p[1] * p[1], p[0], p[1]); };
        auto byRule = [&](const vector<int>& a, const vector<int>& b) { return key(a) < key(b); };
        // priority_queue with "less" is a max-heap: top() is the worst kept point.
        priority_queue<vector<int>, vector<vector<int>>, decltype(byRule)> heap(byRule);
        for (const auto& p : points) {
            if ((int)heap.size() < k) {
                heap.push(p);
            } else if (byRule(p, heap.top())) {
                // Only a point that ranks ahead of the worst kept one can enter the answer.
                heap.pop();
                heap.push(p);
            }
        }
        // Popping a max-heap yields the worst first, so fill the answer from the back.
        vector<vector<int>> out(heap.size());
        for (int i = (int)out.size() - 1; i >= 0; i--) {
            out[i] = heap.top();
            heap.pop();
        }
        return out;
    }
};
