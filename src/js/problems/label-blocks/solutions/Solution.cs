// Adapted from doocs/leetcode (CC BY-SA 4.0): https://github.com/doocs/leetcode/blob/HEAD/solution/0700-0799/0763.Partition%20Labels/Solution.cs
public class Solution {
    // O(n) time - one pass for each letter's last index, one greedy pass to cut.
    public int[] PartitionLabels(string s) {
        int n = s.Length;
        // Lowercase letters only, so a 26-slot table replaces a hash map.
        int[] last = new int[26];
        for (int i = 0; i < n; ++i) {
            last[s[i] - 'a'] = i;
        }
        var sizes = new List<int>();
        for (int i = 0, start = 0, end = 0; i < n; ++i) {
            // Every letter seen in this block drags its end to that letter's final copy.
            end = Math.Max(end, last[s[i] - 'a']);
            // Reaching the furthest final copy means no letter here appears later: cut now.
            if (i == end) {
                sizes.Add(i - start + 1);
                start = i + 1;
            }
        }
        return sizes.ToArray();
    }
}
