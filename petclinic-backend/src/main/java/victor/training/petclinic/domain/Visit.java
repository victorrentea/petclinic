package victor.training.petclinic.domain;

import jakarta.persistence.*;
import jakarta.validation.ValidationException;
import jakarta.validation.constraints.NotEmpty;

import java.time.LocalDate;
import java.time.LocalTime;
import java.time.Period;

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

    /** How far ahead of today a visit may be booked. */
    public static final Period BOOKING_HORIZON = Period.ofYears(1);

    /** A visit can't predate its pet, nor be booked further ahead than {@link #BOOKING_HORIZON}. */
    public void requireDateInRange() {
        if (date == null) {
            return; // the API still lets a visit go undated
        }
        LocalDate birthDate = pet.getBirthDate();
        if (birthDate != null && date.isBefore(birthDate)) {
            throw new ValidationException(
                    "Visit date " + date + " is before the pet's birth date " + birthDate);
        }
        LocalDate latest = LocalDate.now().plus(BOOKING_HORIZON);
        if (date.isAfter(latest)) {
            throw new ValidationException(
                    "Visit date " + date + " is more than 1 year ahead (latest " + latest + ")");
        }
    }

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
}
