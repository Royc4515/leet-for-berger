public class Solution {
    // O(log n) time, O(1) space - the walk of digit-square sums must repeat (every value after the
    // first step is at most 810), so Floyd's fast and slow pointers find the loop without a set.
    public bool IsHappy(int n) {
        int slow = n;
        int fast = Step(n);
        // The fast pointer gains one step per round, so it meets the slow one inside the loop;
        // stopping early at 1 is safe because 1 maps to itself.
        while (fast != 1 && slow != fast) {
            slow = Step(slow);
            fast = Step(Step(fast));
        }
        return fast == 1;
    }

    // At most 10 digits of at most 81 each, so the sum never overflows an int.
    private static int Step(int x) {
        int total = 0;
        while (x > 0) {
            int d = x % 10;
            total += d * d;
            x /= 10;
        }
        return total;
    }
}
