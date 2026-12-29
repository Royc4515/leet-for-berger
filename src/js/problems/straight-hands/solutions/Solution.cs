public class Solution {
    // O(n log n) time - the smallest card left can only start a group, so that group is forced.
    public bool IsNStraightHand(int[] hand, int groupSize) {
        if (hand.Length % groupSize != 0) {
            return false;
        }
        var cnt = new Dictionary<int, int>();
        foreach (int x in hand) {
            cnt[x] = cnt.GetValueOrDefault(x) + 1;
        }
        // Sorted copy of the distinct values: changing a SortedDictionary while walking it throws.
        int[] keys = cnt.Keys.ToArray();
        Array.Sort(keys);
        foreach (int x in keys) {
            int c = cnt[x];
            if (c == 0) {
                continue;
            }
            // All c copies of x start their own group, so each next value needs c copies too.
            for (int y = x; y < x + groupSize; ++y) {
                if (!cnt.TryGetValue(y, out int have) || have < c) {
                    return false;
                }
                cnt[y] = have - c;
            }
        }
        return true;
    }
}
