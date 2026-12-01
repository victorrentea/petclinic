package victor.training.petclinic.domain;

import jakarta.persistence.*;
import jakarta.validation.constraints.NotEmpty;

import java.time.LocalDate;
import java.time.LocalTime;
import java.util.Optional;

@Entity
@Table(name = "visits")
public class Visit {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    protected Integer id;

    @Column(name = "visit_date", columnDefinition = "DATE")
    private LocalDate date = LocalDate.now();

    /** Exact local time of the appointment; null on legacy rows created before V4. */
    @Column(name = "visit_time", columnDefinition = "TIME")
    private LocalTime time;

    @NotEmpty
    private String description;

    @ManyToOne
    @JoinColumn(name = "pet_id")
    private Pet pet;

    public Integer getId() {
        return id;
    }

    public void setId(Integer id) {
        this.id = id;
    }

    public LocalDate getDate() {
        return date;
    }

    public void setDate(LocalDate date) {
        this.date = date;
    }

    public LocalTime getTime() {
        return time;
    }

    public void setTime(LocalTime time) {
        this.time = time;
    }

    public String getDescription() {
        return description;
    }

    public void setDescription(String description) {
        this.description = description;
    }

    public Pet getPet() {
        return pet;
    }

    public void setPet(Pet pet) {
        this.pet = pet;
    }

    /**
     * A visit is dated between its pet's birth and one year from today (issue #40).
     * @return why {@code date} is refused, or empty when it is in range (or not given)
     */
    public static Optional<String> dateOutOfRange(LocalDate date, LocalDate petBirthDate) {
        if (date == null) {
            return Optional.empty();
        }
        if (petBirthDate != null && date.isBefore(petBirthDate)) {
            return Optional.of("Date cannot be before the pet's birth date (" + petBirthDate + ")");
        }
        LocalDate latest = LocalDate.now().plusYears(1);
        if (date.isAfter(latest)) {
            return Optional.of("Date cannot be more than a year ahead (latest " + latest + ")");
        }
        return Optional.empty();
    }
}
