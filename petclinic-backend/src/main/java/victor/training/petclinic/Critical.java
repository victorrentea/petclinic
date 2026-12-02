package victor.training.petclinic;

import java.lang.annotation.ElementType;
import java.lang.annotation.Retention;
import java.lang.annotation.RetentionPolicy;
import java.lang.annotation.Target;

/**
 * Marks a method that must not break unnoticed.
 *
 * <p>Critical with it: everything it runs, and every call leading to it from an entry point.
 * A pull request changing a line of any of them is flagged ☢️ by /human-review. Read from the
 * source, so it leaves nothing in the bytecode. Mark sparingly: every helper it runs counts.
 */
@Target(ElementType.METHOD)
@Retention(RetentionPolicy.SOURCE)
public @interface Critical {
}
