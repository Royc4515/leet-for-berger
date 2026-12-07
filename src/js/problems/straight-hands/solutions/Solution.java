// Adapted from doocs/leetcode (CC BY-SA 4.0): https://github.com/doocs/leetcode/blob/HEAD/solution/0800-0899/0846.Hand%20of%20Straights/Solution.java
import java.util.*;

class Solution {
    // O(n log n) time - the smallest card left can only start a group, so that group is forced.
    public boolean isNStraightHand(int[] hand, int groupSize) {
        if (hand.length % groupSize != 0) {
            return false;
        }
        // A TreeMap hands out the distinct values in ascending order.
        TreeMap<Integer, Integer> cnt = new TreeMap<>();
        for (int x : hand) {
            cnt.merge(x, 1, Integer::sum);
        }
        for (Map.Entry<Integer, Integer> e : cnt.entrySet()) {
            int x = e.getKey();
            int c = e.getValue();
            if (c == 0) {
                continue;
            }
            // All c copies of x start their own group, so each next value needs c copies too.
            for (int y = x; y < x + groupSize; ++y) {
                Integer have = cnt.get(y);
                if (have == null || have < c) {
                    return false;
                }
                // Replacing the value of an existing key is not a structural change, so the walk goes on.
                cnt.put(y, have - c);
            }
        }
        return true;
    }
}
