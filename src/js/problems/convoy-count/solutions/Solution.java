// Adapted from doocs/leetcode (CC BY-SA 4.0): https://github.com/doocs/leetcode/blob/HEAD/solution/0800-0899/0853.Car%20Fleet/Solution.java
class Solution {
    // O(n log n) - sort cars from the front; a car starts a new convoy only when it would arrive
    // strictly later than the convoy ahead, otherwise it catches that convoy by the target.
    public int carFleet(int target, int[] position, int[] speed) {
        int n = position.length;
        // Packing (position, index) into one long sorts primitives, with no boxed comparator.
        long[] keys = new long[n];
        for (int i = 0; i < n; i++) keys[i] = ((long) position[i] << 20) | i;
        java.util.Arrays.sort(keys);
        int convoys = 0;
        // Arrival time of the convoy ahead as leadDist / leadSpeed; 0 / 1 before the first car.
        long leadDist = 0, leadSpeed = 1;
        for (int k = n - 1; k >= 0; k--) {
            int i = (int) (keys[k] & ((1 << 20) - 1));
            long dist = target - position[i];
            // Cross-multiplied in 64 bits: both products reach 10^12, past int range.
            if (dist * leadSpeed > leadDist * speed[i]) {
                convoys++;
                leadDist = dist;
                leadSpeed = speed[i];
            }
        }
        return convoys;
    }
}
