// Adapted from doocs/leetcode (CC BY-SA 4.0): https://github.com/doocs/leetcode/blob/HEAD/solution/1800-1899/1851.Minimum%20Interval%20to%20Include%20Each%20Query/Solution.cpp
class Solution {
public:
    // O((n + q) log(n + q)) time - answer the queries from smallest to largest, keeping every
    // interval that has started in a min-heap keyed by size.
    vector<int> minInterval(vector<vector<int>>& intervals, vector<int>& queries) {
        int n = intervals.size(), m = queries.size();
        sort(intervals.begin(), intervals.end());
        vector<int> order(m);
        iota(order.begin(), order.end(), 0);
        sort(order.begin(), order.end(), [&](int a, int b) { return queries[a] < queries[b]; });
        vector<int> answer(m, -1);
        // Pairs are (size, right); greater<> turns the max-heap into a min-heap.
        priority_queue<pair<int, int>, vector<pair<int, int>>, greater<>> heap;
        int i = 0;
        for (int j : order) {
            int x = queries[j];
            while (i < n && intervals[i][0] <= x) {
                // Both ends are inclusive, hence the + 1.
                heap.emplace(intervals[i][1] - intervals[i][0] + 1, intervals[i][1]);
                i++;
            }
            // An interval that ended before x also ended before every later (larger) query.
            while (!heap.empty() && heap.top().second < x) heap.pop();
            if (!heap.empty()) answer[j] = heap.top().first;
        }
        return answer;
    }
};
